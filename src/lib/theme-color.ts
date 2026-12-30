export const LIGHT_THEME_COLOR = "#ffffff";
export const DARK_THEME_COLOR = "#080808"; // matches dark --background oklch(0.13 0 0)

export const THEME_COLOR_PREPAINT_SCRIPT = `try{var d=localStorage.getItem("theme")==="dark";var c=d?"${DARK_THEME_COLOR}":"${LIGHT_THEME_COLOR}";var m=document.querySelector('meta[name="theme-color"]');if(!m){m=document.createElement("meta");m.setAttribute("name","theme-color");document.head.appendChild(m);}m.removeAttribute("media");m.setAttribute("content",c);document.documentElement.style.colorScheme=d?"dark":"light";}catch(e){}`;
