import { useMemo } from 'react'

const ALPHANUMERIC = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:'
const bitsOf = (value:number,count:number) => Array.from({length:count},(_,index)=>(value>>(count-1-index))&1)

function gfMultiply(left:number,right:number) {
  let result=0
  for(let bit=0;bit<8;bit++) {
    if(right&1) result^=left
    right>>=1
    left<<=1
    if(left&0x100) left^=0x11d
  }
  return result
}
function reedSolomonGenerator(degree:number) {
  let polynomial=[1]
  for(let index=0;index<degree;index++) {
    let root=1
    for(let power=0;power<index;power++) root=gfMultiply(root,2)
    const next=Array(polynomial.length+1).fill(0)
    polynomial.forEach((coefficient,position)=>{
      next[position]^=coefficient
      next[position+1]^=gfMultiply(coefficient,root)
    })
    polynomial=next
  }
  return polynomial
}
function reedSolomonRemainder(data:number[],degree:number) {
  const generator=reedSolomonGenerator(degree)
  const remainder=[...data,...Array(degree).fill(0)]
  for(let index=0;index<data.length;index++) {
    const factor=remainder[index]
    if(factor) generator.forEach((coefficient,offset)=>{remainder[index+offset]^=gfMultiply(coefficient,factor)})
  }
  return remainder.slice(-degree)
}

/** Version 1-L QR, alphanumeric mode. Study Space codes from 10 to 25 characters fit comfortably. */
export function buildReferralQrMatrix(value:string):boolean[][]|null {
  const code=value.toUpperCase()
  if(code.length<10||code.length>25||![...code].every(character=>ALPHANUMERIC.includes(character))) return null

  const bits:number[]=[...bitsOf(0b0010,4),...bitsOf(code.length,9)]
  let index=0
  while(index+1<code.length) {
    bits.push(...bitsOf(ALPHANUMERIC.indexOf(code[index])*45+ALPHANUMERIC.indexOf(code[index+1]),11))
    index+=2
  }
  if(index<code.length) bits.push(...bitsOf(ALPHANUMERIC.indexOf(code[index]),6))
  bits.push(...Array(Math.min(4,152-bits.length)).fill(0))
  while(bits.length%8) bits.push(0)
  const data:number[]=[]
  for(let offset=0;offset<bits.length;offset+=8) {
    let byte=0
    for(let bit=0;bit<8;bit++) byte=(byte<<1)|(bits[offset+bit]||0)
    data.push(byte)
  }
  const padding=[0xec,0x11]
  while(data.length<19) data.push(padding[(data.length-(bits.length/8))%2])
  const stream=[...data,...reedSolomonRemainder(data,7)].flatMap(byte=>bitsOf(byte,8))

  const size=21
  const matrix:(boolean|null)[][]=Array.from({length:size},()=>Array(size).fill(null))
  const finder=(top:number,left:number)=>{
    for(let dy=-1;dy<=7;dy++) for(let dx=-1;dx<=7;dx++) {
      const row=top+dy,column=left+dx
      if(row<0||row>=size||column<0||column>=size) continue
      matrix[row][column]=dy>=0&&dy<=6&&dx>=0&&dx<=6
        ? dy===0||dy===6||dx===0||dx===6||(dy>=2&&dy<=4&&dx>=2&&dx<=4)
        : false
    }
  }
  finder(0,0);finder(0,size-7);finder(size-7,0)
  for(let position=8;position<size-8;position++) {
    matrix[6][position]=position%2===0
    matrix[position][6]=position%2===0
  }

  const formatData=(0b01<<3)
  let formatRemainder=formatData<<10
  while(formatRemainder>=(1<<10)) {
    const degree=31-Math.clz32(formatRemainder)
    formatRemainder^=0x537<<(degree-10)
  }
  const format=((formatData<<10)|formatRemainder)^0x5412
  const formatBits=bitsOf(format,15)
  for(let bit=0;bit<6;bit++) matrix[8][bit]=Boolean(formatBits[bit])
  matrix[8][7]=Boolean(formatBits[6])
  matrix[8][8]=Boolean(formatBits[7])
  matrix[7][8]=Boolean(formatBits[8])
  for(let bit=9;bit<15;bit++) matrix[14-bit][8]=Boolean(formatBits[bit])
  for(let bit=0;bit<7;bit++) matrix[size-1-bit][8]=Boolean(formatBits[bit])
  for(let bit=7;bit<15;bit++) matrix[8][size-15+bit]=Boolean(formatBits[bit])
  matrix[size-8][8]=true

  let streamIndex=0
  let upward=true
  let column=size-1
  while(column>0) {
    if(column===6) column--
    for(let vertical=0;vertical<size;vertical++) {
      const row=upward?size-1-vertical:vertical
      for(let offset=0;offset<2;offset++) {
        const currentColumn=column-offset
        if(matrix[row][currentColumn]===null) {
          let bit=stream[streamIndex++]||0
          if((row+currentColumn)%2===0) bit^=1
          matrix[row][currentColumn]=Boolean(bit)
        }
      }
    }
    upward=!upward
    column-=2
  }
  return matrix.map(row=>row.map(value=>Boolean(value)))
}

export default function ReferralQRCode({value,size=156}:{value:string;size?:number}) {
  const matrix=useMemo(()=>buildReferralQrMatrix(value),[value])
  const path=useMemo(()=>{
    if(!matrix)return ''
    let commands=''
    matrix.forEach((row,r)=>row.forEach((black,c)=>{if(black)commands+=`M${c+4} ${r+4}h1v1h-1z`}))
    return commands
  },[matrix])
  if(!matrix)return <div className="referral-qr-placeholder">Your QR code will appear when your code is ready.</div>
  return <svg className="referral-qr-code" viewBox="0 0 29 29" width={size} height={size} role="img" aria-label={`QR code for Study Space invitation code ${value}`} shapeRendering="crispEdges">
    <rect width="29" height="29" fill="#ffffff"/>
    <path d={path} fill="#111827"/>
  </svg>
}
