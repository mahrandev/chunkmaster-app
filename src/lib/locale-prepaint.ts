export const DEFAULT_LOCALE = "en" as const;

export const LOCALE_PREPAINT_SCRIPT = `try{var l=localStorage.getItem("chunkmaster_language");if(l!=="en"&&l!=="ar"){var m=document.cookie.match(/(?:^|;\\s*)chunkmaster_language=(en|ar)(?:;|$)/);if(m)l=m[1];}if(l==="ar"){document.documentElement.lang="ar";document.documentElement.dir="rtl";}else{document.documentElement.lang="en";document.documentElement.dir="ltr";}}catch(e){}`;
