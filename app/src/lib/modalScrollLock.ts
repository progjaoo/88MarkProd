let openModals=0;
let restorePage:(()=>void)|undefined;

/** One document lock shared by nested dialogs; retain the user's scroll position. */
export function lockModalScroll(){
 if(openModals++===0){
  const body=document.body,x=window.scrollX,y=window.scrollY;
  const properties=['position','top','left','right','width'];
  const previous=properties.map(key=>({key,value:body.style.getPropertyValue(key),priority:body.style.getPropertyPriority(key)}));
  body.style.position='fixed';body.style.top=`-${y}px`;body.style.left=`-${x}px`;body.style.right='0';body.style.width='100%';
  restorePage=()=>{for(const {key,value,priority} of previous){if(value)body.style.setProperty(key,value,priority);else body.style.removeProperty(key);}window.scrollTo(x,y);};
 }
 let released=false;
 return()=>{if(released)return;released=true;if(--openModals===0){restorePage?.();restorePage=undefined;}};
}
