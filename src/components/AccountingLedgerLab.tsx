import { useEffect, useMemo, useState } from "react";
import { ClipboardList, Landmark, RotateCcw, Scale, Wallet } from "lucide-react";
import {
  listLabActivityAttempts, listPendingLabActivityAttempts, saveLabActivityAttempt,
  setLabActivityAttemptSyncStatus,
} from "../lib/labActivityPersistence";
import { syncLabPracticeRecord } from "../lib/labActivitySync";
import type { LabActivityAttemptRecord } from "../data/db";
import "./AccountingLedgerLab.css";

type AccountType = "asset" | "liability" | "equity" | "income" | "expense";
type Account = { code: string; name: string; type: AccountType; normal: "debit" | "credit" };
type JournalEntry = {
  id: string; date: string; reference: string; description: string;
  debitAccount: string; creditAccount: string; amount: number;
};
type Tab = "journal" | "ledger" | "trial" | "corrections" | "bank" | "statements";
type WorkspaceSnapshot = {
  entries: JournalEntry[];
  bankStatementBalance: number;
  depositsInTransit: number;
  unpresentedCheques: number;
  bankErrorAdjustment: number;
};

const ACTIVITY_ID = "accounting-ledger-workspace";
const accounts: Account[] = [
  { code: "1000", name: "Cash / Bank", type: "asset", normal: "debit" },
  { code: "1100", name: "Accounts receivable", type: "asset", normal: "debit" },
  { code: "1200", name: "Inventory", type: "asset", normal: "debit" },
  { code: "1500", name: "Equipment", type: "asset", normal: "debit" },
  { code: "2000", name: "Accounts payable", type: "liability", normal: "credit" },
  { code: "2100", name: "Loan payable", type: "liability", normal: "credit" },
  { code: "2990", name: "Suspense account", type: "liability", normal: "credit" },
  { code: "3000", name: "Capital", type: "equity", normal: "credit" },
  { code: "3100", name: "Drawings", type: "equity", normal: "debit" },
  { code: "4000", name: "Sales revenue", type: "income", normal: "credit" },
  { code: "4100", name: "Service revenue", type: "income", normal: "credit" },
  { code: "5000", name: "Purchases", type: "expense", normal: "debit" },
  { code: "5100", name: "Rent expense", type: "expense", normal: "debit" },
  { code: "5200", name: "Wages expense", type: "expense", normal: "debit" },
  { code: "5300", name: "Utilities expense", type: "expense", normal: "debit" },
];
const today = () => new Date().toISOString().slice(0, 10);
const money = (value: number) => "E" + Math.abs(value).toLocaleString("en-SZ", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const accountByName = (name: string) => accounts.find(account => account.name === name);
const openingSnapshot = (): WorkspaceSnapshot => ({
  entries: [], bankStatementBalance: 0, depositsInTransit: 0, unpresentedCheques: 0, bankErrorAdjustment: 0,
});

export default function AccountingLedgerLab({ studentId }: { studentId: string | null }) {
  const [tab, setTab] = useState<Tab>("journal");
  const [loaded, setLoaded] = useState(!studentId);
  const [attemptId, setAttemptId] = useState(() => crypto.randomUUID());
  const [createdAt, setCreatedAt] = useState(() => new Date().toISOString());
  const [entries, setEntries] = useState<JournalEntry[]>([]);
  const [date, setDate] = useState(today());
  const [reference, setReference] = useState("");
  const [description, setDescription] = useState("");
  const [debitAccount, setDebitAccount] = useState("Cash / Bank");
  const [creditAccount, setCreditAccount] = useState("Capital");
  const [amount, setAmount] = useState("1000");
  const [selectedAccount, setSelectedAccount] = useState("Cash / Bank");
  const [bankStatementBalance, setBankStatementBalance] = useState(0);
  const [depositsInTransit, setDepositsInTransit] = useState(0);
  const [unpresentedCheques, setUnpresentedCheques] = useState(0);
  const [bankErrorAdjustment, setBankErrorAdjustment] = useState(0);
  const [message, setMessage] = useState("Your practice is kept separate from official assessment marks.");
  const [saving, setSaving] = useState(false);

  const totals = useMemo(() => {
    const result = new Map<string, { debit: number; credit: number }>();
    for (const account of accounts) result.set(account.name, { debit: 0, credit: 0 });
    for (const entry of entries) {
      const debit = result.get(entry.debitAccount);
      const credit = result.get(entry.creditAccount);
      if (debit) debit.debit += entry.amount;
      if (credit) credit.credit += entry.amount;
    }
    return result;
  }, [entries]);

  const trialRows = useMemo(() => accounts.map(account => {
    const row = totals.get(account.name) ?? { debit: 0, credit: 0 };
    const net = row.debit - row.credit;
    const debitBalance = Math.max(0, net);
    const creditBalance = Math.max(0, -net);
    return { ...account, debitBalance, creditBalance };
  }).filter(row => row.debitBalance > 0.0001 || row.creditBalance > 0.0001), [totals]);

  const trialDebit = trialRows.reduce((sum, row) => sum + row.debitBalance, 0);
  const trialCredit = trialRows.reduce((sum, row) => sum + row.creditBalance, 0);
  const selected = totals.get(selectedAccount) ?? { debit: 0, credit: 0 };
  const selectedNet = selected.debit - selected.credit;
  const selectedNormal = accountByName(selectedAccount)?.normal ?? "debit";
  const ledgerBalance = selectedNormal === "debit" ? selectedNet : -selectedNet;
  const bankLedger = (totals.get("Cash / Bank")?.debit ?? 0) - (totals.get("Cash / Bank")?.credit ?? 0);
  const adjustedBank = bankStatementBalance + depositsInTransit - unpresentedCheques + bankErrorAdjustment;
  const bankDifference = adjustedBank - bankLedger;
  const bankReconciliationStarted = entries.length > 0 || bankStatementBalance !== 0 || depositsInTransit !== 0 || unpresentedCheques !== 0 || bankErrorAdjustment !== 0;
  const revenue = accounts.filter(account => account.type === "income")
    .reduce((sum, account) => sum + Math.max(0, (totals.get(account.name)?.credit ?? 0) - (totals.get(account.name)?.debit ?? 0)), 0);
  const expenses = accounts.filter(account => account.type === "expense")
    .reduce((sum, account) => sum + Math.max(0, (totals.get(account.name)?.debit ?? 0) - (totals.get(account.name)?.credit ?? 0)), 0);
  const profit = revenue - expenses;
  const assets = accounts.filter(account => account.type === "asset")
    .reduce((sum, account) => sum + Math.max(0, (totals.get(account.name)?.debit ?? 0) - (totals.get(account.name)?.credit ?? 0)), 0);
  const liabilities = accounts.filter(account => account.type === "liability")
    .reduce((sum, account) => sum + Math.max(0, (totals.get(account.name)?.credit ?? 0) - (totals.get(account.name)?.debit ?? 0)), 0);
  const capital = Math.max(0, (totals.get("Capital")?.credit ?? 0) - (totals.get("Capital")?.debit ?? 0));
  const drawings = Math.max(0, (totals.get("Drawings")?.debit ?? 0) - (totals.get("Drawings")?.credit ?? 0));
  const closingEquity = capital - drawings + profit;

  useEffect(() => {
    if (!studentId) { setLoaded(true); return; }
    let active = true;
    setLoaded(false);
    setEntries([]);
    setBankStatementBalance(0);
    setDepositsInTransit(0);
    setUnpresentedCheques(0);
    setBankErrorAdjustment(0);
    setAttemptId(crypto.randomUUID());
    setCreatedAt(new Date().toISOString());
    void listLabActivityAttempts(studentId, ACTIVITY_ID).then(records => {
      const record = records.find(item => item.answer && typeof item.answer === "object" && (item.answer as { kind?: string }).kind === "accounting-ledger");
      if (!active || !record) return;
      const saved = (record.answer as { snapshot?: WorkspaceSnapshot }).snapshot;
      if (saved && Array.isArray(saved.entries)) {
        setEntries(saved.entries);
        setBankStatementBalance(Number(saved.bankStatementBalance) || 0);
        setDepositsInTransit(Number(saved.depositsInTransit) || 0);
        setUnpresentedCheques(Number(saved.unpresentedCheques) || 0);
        setBankErrorAdjustment(Number(saved.bankErrorAdjustment) || 0);
        setAttemptId(record.id);
        setCreatedAt(record.createdAt);
        setMessage(record.syncStatus === "synced" ? "Your accounting workspace is saved and synced." : "Your saved accounting workspace has been restored from this device.");
      }
    }).catch(() => {
      if (active) setMessage("Your accounting workspace could not be restored. Existing cloud and local records remain unchanged.");
    }).finally(() => { if (active) setLoaded(true); });
    return () => { active = false; };
  }, [studentId]);

  useEffect(() => {
    if (!studentId || !loaded) return;
    const snapshot: WorkspaceSnapshot = { entries, bankStatementBalance, depositsInTransit, unpresentedCheques, bankErrorAdjustment };
    const answer = { kind: "accounting-ledger", snapshot };
    const timer = window.setTimeout(() => {
      void (async () => {
        setSaving(true);
        const record: LabActivityAttemptRecord = {
          id: attemptId, activityId: ACTIVITY_ID, studentId, answer, correct: null,
          hintsUsed: 0, createdAt, status: "in_progress", syncStatus: "local",
          assessmentType: "personal_practice",
        };
        try {
          await saveLabActivityAttempt(record);
          if (navigator.onLine) {
            await setLabActivityAttemptSyncStatus(studentId, attemptId, "syncing", answer);
            const synced = await syncLabPracticeRecord({
              id: attemptId, studentId, activityId: ACTIVITY_ID,
              subjectName: "Accounting", topic: "Double-entry ledger practice",
              materialSnapshot: { kind: "accounting-ledger", accounts: accounts.map(({ code, name, type, normal }) => ({ code, name, type, normal })) },
              responses: { workspace: snapshot }, correct: null, hintsUsed: 0,
              assessmentType: "personal_practice", status: "in_progress", createdAt,
            });
            await setLabActivityAttemptSyncStatus(studentId, attemptId, synced ? "synced" : "error", answer);
            setMessage(synced ? "Accounting practice saved and synced. It does not affect official marks." : "Saved on this device. Cloud sync will retry when the connection is available.");
          } else {
            setMessage("Saved on this device. It will sync when you reconnect.");
          }
        } catch {
          setMessage("Your accounting work is still visible here, but this save did not complete. Please keep this page open and retry.");
        } finally {
          setSaving(false);
        }
      })();
    }, 450);
    return () => window.clearTimeout(timer);
  }, [studentId, loaded, attemptId, createdAt, entries, bankStatementBalance, depositsInTransit, unpresentedCheques, bankErrorAdjustment]);

  useEffect(() => {
    if (!studentId) return;
    const syncPending = async () => {
      if (!navigator.onLine) return;
      try {
        const pending = await listPendingLabActivityAttempts(studentId);
        for (const record of pending) {
          const answer = record.answer as { kind?: string; snapshot?: WorkspaceSnapshot };
          if (record.activityId !== ACTIVITY_ID || answer?.kind !== "accounting-ledger" || !answer.snapshot) continue;
          await setLabActivityAttemptSyncStatus(studentId, record.id, "syncing", record.answer);
          const synced = await syncLabPracticeRecord({
            id: record.id, studentId, activityId: ACTIVITY_ID,
            subjectName: "Accounting", topic: "Double-entry ledger practice",
            materialSnapshot: { kind: "accounting-ledger", accounts: accounts.map(({ code, name, type, normal }) => ({ code, name, type, normal })) },
            responses: { workspace: answer.snapshot }, correct: null, hintsUsed: 0,
            assessmentType: "personal_practice", status: record.status === "submitted" ? "submitted" : "in_progress", createdAt: record.createdAt,
          });
          await setLabActivityAttemptSyncStatus(studentId, record.id, synced ? "synced" : "error", record.answer);
        }
      } catch {
        // Pending accounting practice remains available locally for the next retry.
      }
    };
    const onOnline = () => { void syncPending(); };
    void syncPending();
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  }, [studentId]);

  function postEntry() {
    const value = Number(amount);
    if (!description.trim()) { setMessage("Add a clear transaction narration before posting."); return; }
    if (!date || !Number.isFinite(Date.parse(date))) { setMessage("Choose a valid transaction date."); return; }
    if (!Number.isFinite(value) || value <= 0 || value > 1000000000) { setMessage("Enter a positive amount up to E1,000,000,000."); return; }
    if (debitAccount === creditAccount) { setMessage("Choose different debit and credit accounts."); return; }
    const entry: JournalEntry = {
      id: crypto.randomUUID(), date, reference: reference.trim().slice(0, 40),
      description: description.trim().slice(0, 180), debitAccount, creditAccount, amount: Math.round(value * 100) / 100,
    };
    setEntries(current => [...current, entry]);
    setDescription("");
    setReference("");
    setMessage("Balanced journal entry added. Check the ledger and trial balance.");
  }

  function removeEntry(id: string) {
    setEntries(current => current.filter(entry => entry.id !== id));
  }

  function clearWorkspace() {
    if (!window.confirm("Clear all entries and reconciliation figures in this personal practice workspace?")) return;
    setEntries([]);
    setBankStatementBalance(0);
    setDepositsInTransit(0);
    setUnpresentedCheques(0);
    setBankErrorAdjustment(0);
    setMessage("Practice workspace cleared. The empty state will be saved locally.");
  }

  const tabs: { id: Tab; label: string; icon: typeof ClipboardList }[] = [
    { id: "journal", label: "Journal", icon: ClipboardList },
    { id: "ledger", label: "Ledgers", icon: BookOpenIcon },
    { id: "trial", label: "Trial balance", icon: Scale },
    { id: "corrections", label: "Error correction", icon: RotateCcw },
    { id: "bank", label: "Bank reconciliation", icon: Landmark },
    { id: "statements", label: "Statements", icon: Wallet },
  ];

  return (
    <section className="accounting-ledger-lab">
      <header className="accounting-ledger-header">
        <div><span className="accounting-kicker">ACCOUNTING PRACTICE WORKSPACE</span><h2>From journal to financial statements</h2><p>Build balanced double entries, inspect account ledgers, prepare a trial balance, correct errors and reconcile the bank. This is formative practice, not an official mark.</p></div>
        <div className="accounting-ledger-status"><strong>{entries.length}</strong><span>journal entries</span></div>
      </header>
      <nav className="accounting-tabs" aria-label="Accounting practice sections">
        {tabs.map(item => { const Icon = item.icon; return <button type="button" key={item.id} className={tab === item.id ? "active" : ""} onClick={() => setTab(item.id)}><Icon size={15}/>{item.label}</button>; })}
      </nav>

      {tab === "journal" && <div className="accounting-layout">
        <section className="accounting-panel">
          <h3>Record a transaction</h3>
          <div className="accounting-form-grid">
            <label>Date<input type="date" value={date} onChange={event => setDate(event.target.value)}/></label>
            <label>Reference<input value={reference} onChange={event => setReference(event.target.value)} maxLength={40} placeholder="e.g. J001"/></label>
            <label className="wide">Narration<input value={description} onChange={event => setDescription(event.target.value)} maxLength={180} placeholder="Describe the business transaction"/></label>
            <label>Debit account<select value={debitAccount} onChange={event => setDebitAccount(event.target.value)}>{accounts.map(account => <option key={account.code} value={account.name}>{account.code} · {account.name}</option>)}</select></label>
            <label>Credit account<select value={creditAccount} onChange={event => setCreditAccount(event.target.value)}>{accounts.map(account => <option key={account.code} value={account.name}>{account.code} · {account.name}</option>)}</select></label>
            <label>Amount (E)<input type="number" min="0.01" max="1000000000" step="0.01" value={amount} onChange={event => setAmount(event.target.value)}/></label>
          </div>
          <button type="button" className="accounting-primary" onClick={postEntry}>Post balanced entry</button>
          <p className="accounting-note">Every journal entry must have equal debit and credit values. Select the correct accounts based on the transaction, not merely to make the totals balance.</p>
        </section>
        <aside className="accounting-panel accounting-summary">
          <div><span>Total debits</span><strong>{money(entries.reduce((sum, entry) => sum + entry.amount, 0))}</strong></div>
          <div><span>Total credits</span><strong>{money(entries.reduce((sum, entry) => sum + entry.amount, 0))}</strong></div>
          <div><span>Trial balance</span><strong>{Math.abs(trialDebit - trialCredit) < 0.005 ? "Balanced" : "Out of balance"}</strong></div>
          <button type="button" className="accounting-secondary" onClick={clearWorkspace} disabled={!entries.length && !bankStatementBalance && !depositsInTransit && !unpresentedCheques && !bankErrorAdjustment}>Clear workspace</button>
        </aside>
        <section className="accounting-panel accounting-wide">
          <div className="accounting-panel-title"><h3>General journal</h3><span>{entries.length} entries</span></div>
          {entries.length ? <div className="accounting-table-wrap"><table><thead><tr><th>Date / Ref</th><th>Narration</th><th>Debit account</th><th>Credit account</th><th>Amount</th><th></th></tr></thead><tbody>{[...entries].reverse().map(entry => <tr key={entry.id}><td>{entry.date}<small>{entry.reference || "—"}</small></td><td>{entry.description}</td><td>{entry.debitAccount}</td><td>{entry.creditAccount}</td><td>{money(entry.amount)}</td><td><button type="button" className="accounting-remove" onClick={() => removeEntry(entry.id)} aria-label={"Remove " + entry.description}>Remove</button></td></tr>)}</tbody></table></div> : <p className="accounting-empty">No transactions have been entered. Start with an owner investment, cash sale or expense payment.</p>}
        </section>
      </div>}

      {tab === "ledger" && <div className="accounting-layout">
        <section className="accounting-panel"><h3>Choose an account</h3><label className="accounting-select">Ledger account<select value={selectedAccount} onChange={event => setSelectedAccount(event.target.value)}>{accounts.map(account => <option key={account.code} value={account.name}>{account.code} · {account.name}</option>)}</select></label><div className="accounting-ledger-balance"><span>Closing balance</span><strong>{money(ledgerBalance)}</strong><small>{ledgerBalance >= 0 ? selectedNormal + " balance" : (selectedNormal === "debit" ? "credit" : "debit") + " balance"}</small></div></section>
        <section className="accounting-panel accounting-wide"><h3>{selectedAccount} ledger</h3><div className="accounting-table-wrap"><table><thead><tr><th>Date</th><th>Details</th><th>Debit (E)</th><th>Credit (E)</th><th>Running balance</th></tr></thead><tbody>
          {entries.filter(entry => entry.debitAccount === selectedAccount || entry.creditAccount === selectedAccount).sort((a,b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id)).map((entry,index,array) => {
            const debit = entry.debitAccount === selectedAccount ? entry.amount : 0;
            const credit = entry.creditAccount === selectedAccount ? entry.amount : 0;
            const running = array.slice(0,index+1).reduce((sum,item) => sum + (item.debitAccount === selectedAccount ? item.amount : -item.amount),0);
            return <tr key={entry.id}><td>{entry.date}</td><td>{entry.description}</td><td>{debit ? money(debit) : "—"}</td><td>{credit ? money(credit) : "—"}</td><td>{money(Math.abs(running))} {running === 0 ? "" : running > 0 ? "Dr" : "Cr"}</td></tr>;
          })}
          {!entries.some(entry => entry.debitAccount === selectedAccount || entry.creditAccount === selectedAccount) && <tr><td colSpan={5}>No postings for this account yet.</td></tr>}
        </tbody></table></div></section>
      </div>}

      {tab === "trial" && <section className="accounting-panel accounting-wide"><div className="accounting-panel-title"><h3>Trial balance</h3><span>{Math.abs(trialDebit-trialCredit)<0.005 ? "Debits equal credits" : "Difference " + money(trialDebit-trialCredit)}</span></div><div className="accounting-table-wrap"><table><thead><tr><th>Code</th><th>Account</th><th>Debit (E)</th><th>Credit (E)</th></tr></thead><tbody>{trialRows.map(row=><tr key={row.code}><td>{row.code}</td><td>{row.name}</td><td>{row.debitBalance ? money(row.debitBalance) : "—"}</td><td>{row.creditBalance ? money(row.creditBalance) : "—"}</td></tr>)}<tr className="accounting-total-row"><td colSpan={2}>Totals</td><td>{money(trialDebit)}</td><td>{money(trialCredit)}</td></tr></tbody></table></div>{!trialRows.length && <p className="accounting-empty">Your trial balance will populate as you post journal entries.</p>}<p className="accounting-note">A balanced trial balance confirms arithmetic agreement; it does not prove that every transaction is correctly classified or that no errors exist.</p></section>}

      {tab === "corrections" && <div className="accounting-layout"><section className="accounting-panel accounting-wide"><h3>Post a correcting journal entry</h3><p>Describe the original error and post the correcting debit and credit. Keep the original transaction in the journal so the audit trail remains visible.</p><div className="accounting-form-grid">
        <label>Correction date<input type="date" value={date} onChange={event=>setDate(event.target.value)}/></label>
        <label>Reference<input value={reference} onChange={event=>setReference(event.target.value)} maxLength={40} placeholder="e.g. CORR-001"/></label>
        <label className="wide">Correction narration<input value={description} onChange={event=>setDescription(event.target.value)} maxLength={180} placeholder="Explain what was recorded incorrectly and why"/></label>
        <label>Debit account<select value={debitAccount} onChange={event=>setDebitAccount(event.target.value)}>{accounts.map(account=><option key={account.code} value={account.name}>{account.code} · {account.name}</option>)}</select></label>
        <label>Credit account<select value={creditAccount} onChange={event=>setCreditAccount(event.target.value)}>{accounts.map(account=><option key={account.code} value={account.name}>{account.code} · {account.name}</option>)}</select></label>
        <label>Correction amount (E)<input type="number" min="0.01" max="1000000000" step="0.01" value={amount} onChange={event=>setAmount(event.target.value)}/></label>
      </div><button type="button" className="accounting-primary" onClick={postEntry}>Post correcting entry</button><div className="accounting-correction-grid">{[
        ["Wrong account used","Debit the account that should have been charged and credit the account that was incorrectly charged (or reverse and repost where appropriate)."],
        ["Complete omission","Record the omitted transaction with its original date and a correction reference."],
        ["Suspense account","Use Suspense only as a temporary balancing account while the underlying error is investigated."],
        ["Wrong amount","Post the difference required to correct the amount; document the calculation in the narration."],
      ].map(([title,detail])=><article key={title}><strong>{title}</strong><p>{detail}</p></article>)}</div><p className="accounting-note">This tool posts balanced corrections; it does not infer the correct accounts or amount for you. Check the original source document before posting.</p></section></div>}

      {tab === "bank" && <div className="accounting-layout"><section className="accounting-panel"><h3>Bank statement adjustments</h3><div className="accounting-form-grid accounting-bank-grid">
        <label>Bank statement balance (E)<input type="number" step="0.01" value={bankStatementBalance} onChange={event=>setBankStatementBalance(Number(event.target.value)||0)}/></label>
        <label>Deposits in transit (E)<input type="number" step="0.01" value={depositsInTransit} onChange={event=>setDepositsInTransit(Number(event.target.value)||0)}/></label>
        <label>Unpresented cheques (E)<input type="number" step="0.01" value={unpresentedCheques} onChange={event=>setUnpresentedCheques(Number(event.target.value)||0)}/></label>
        <label>Bank error adjustment (E)<input type="number" step="0.01" value={bankErrorAdjustment} onChange={event=>setBankErrorAdjustment(Number(event.target.value)||0)}/></label>
      </div><p className="accounting-note">Enter bank error adjustment as a signed amount: positive increases the corrected statement balance; negative decreases it.</p></section>
      <aside className="accounting-panel accounting-summary"><div><span>Adjusted bank balance</span><strong>{money(adjustedBank)}</strong></div><div><span>Cash / Bank ledger</span><strong>{money(bankLedger)}</strong></div><div><span>Difference</span><strong>{money(bankDifference)}</strong></div><p className={Math.abs(bankDifference)<0.005?"accounting-status-good":"accounting-status-warn"}>{!bankReconciliationStarted ? "Enter statement figures to begin" : Math.abs(bankDifference)<0.005?"Reconciled":"Not yet reconciled"}</p></aside></div>}

      {tab === "statements" && <div className="accounting-statements">
        <section className="accounting-panel"><h3>Income statement</h3><div className="accounting-statement-row"><span>Revenue</span><strong>{money(revenue)}</strong></div><div className="accounting-statement-row"><span>Expenses</span><strong>({money(expenses)})</strong></div><div className="accounting-statement-row total"><span>{profit >= 0 ? "Net profit" : "Net loss"}</span><strong>{money(profit)}</strong></div></section>
        <section className="accounting-panel"><h3>Statement of financial position</h3><div className="accounting-statement-row"><span>Assets</span><strong>{money(assets)}</strong></div><div className="accounting-statement-row"><span>Liabilities</span><strong>{money(liabilities)}</strong></div><div className="accounting-statement-row"><span>Capital less drawings plus profit</span><strong>{money(closingEquity)}</strong></div><div className="accounting-statement-row total"><span>Liabilities + equity</span><strong>{money(liabilities+closingEquity)}</strong></div><p className={Math.abs(assets-liabilities-closingEquity)<0.005?"accounting-status-good":"accounting-status-warn"}>{Math.abs(assets-liabilities-closingEquity)<0.005?"Statement balances":"Statement does not balance — review postings and account classifications"}</p></section>
      </div>}

      <footer className="accounting-ledger-footer"><span role="status">{saving ? "Saving…" : message}</span><span>{studentId ? "Learner-owned practice · offline-first" : "Sign in to save this workspace"}</span></footer>
    </section>
  );
}

function BookOpenIcon(props: { size?: number }) {
  return <ClipboardList size={props.size ?? 15}/>;
}
