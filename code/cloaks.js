const cloaks=[
  {id:'none',name:'None'},
  {id:'google',name:'Google',title:'Google',icon:'assets/Cloaks/google.png'},
  {id:'drive',name:'Drive',title:'My Drive - Google Drive',icon:'assets/Cloaks/drive.png'},
  {id:'docs',name:'Docs',title:'Google Docs',icon:'assets/Cloaks/docs.png'},
  {id:'classroom',name:'Classroom',title:'Classroom',icon:'assets/Cloaks/classroom.png'},
  {id:'clever',name:'Clever',title:'Clever | Portal',icon:'assets/Cloaks/clever.png'},
  {id:'powerschool',name:'PowerSchool',title:'Student and Parent Sign In',icon:'assets/Cloaks/powerschool.png'}
]
function applycloak(id){
  const c=cloaks.find(x=>x.id===id)||cloaks[0]
  document.title=c.title||'Nimbus'
  document.querySelectorAll('link[rel~="icon"]').forEach(n=>n.remove())
  const tag=document.createElement('link')
  tag.rel='icon';tag.type='image/png';tag.href=c.icon||'assets/favicon.png'
  document.head.appendChild(tag)
}
let cloakid='none'
try{cloakid=JSON.parse(localStorage.getItem('nimbus.cloak'))||'none'}catch(err){}
if(cloakid==='canvas')cloakid='clever'
applycloak(cloakid)
