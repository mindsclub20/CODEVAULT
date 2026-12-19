import { useState } from 'react'
export default function App() {
  return (
    <div style={{display:'flex',height:'100vh',alignItems:'center',justifyContent:'center',fontFamily:'system-ui',flexDirection:'column',gap:12}}>
      <h1>CODEVAULT</h1>
      <p>Deploy in progress — refresh in 1 minute.</p>
      <p style={{color:'#666',fontSize:14}}>If this persists, the main App file needs to be restored from the artifact download.</p>
    </div>
  )
}
