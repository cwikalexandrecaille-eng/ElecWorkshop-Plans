(()=>{
'use strict';
const PREFIX='EW_DRAW_V1:', MIN_ZOOM=.5, MIN_TEXT_SIZE=4, MAX_TEXT_SIZE=48, clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n));
const E=(tag,txt,cls)=>{const e=document.createElement(tag);if(txt!==undefined)e.textContent=txt;if(cls)e.className=cls;return e};
const BUILTIN_SYMBOLS=[{"id":"builtin:disjoncteur","slug":"disjoncteur","name":"Disjoncteur 1P","category":"Protection","paths":[["r",0.485,0.035,0.03,0.03],["l",0.5,0.065,0.5,0.18],["l",0.48,0.16,0.52,0.2],["l",0.52,0.16,0.48,0.2],["l",0.425,0.235,0.5,0.43],["l",0.5,0.43,0.5,0.61],["l",0.5,0.61,0.553,0.61],["l",0.553,0.61,0.553,0.685],["l",0.553,0.685,0.5,0.685],["b",0.5,0.685,0.594,0.685,0.594,0.78,0.5,0.78],["l",0.5,0.78,0.5,0.935],["r",0.485,0.935,0.03,0.03]],"active":true},{"id":"builtin:disjoncteur-1pn","slug":"disjoncteur-1pn","name":"Disjoncteur 1P + N","category":"Protection","paths":[["r",0.325,0.035,0.03,0.03],["l",0.34,0.065,0.34,0.18],["l",0.32,0.16,0.36,0.2],["l",0.36,0.16,0.32,0.2],["l",0.265,0.235,0.34,0.43],["l",0.34,0.43,0.34,0.61],["r",0.325,0.935,0.03,0.03],["r",0.645,0.035,0.03,0.03],["l",0.66,0.065,0.66,0.18],["l",0.64,0.16,0.68,0.2],["l",0.68,0.16,0.64,0.2],["l",0.585,0.235,0.66,0.43],["l",0.66,0.43,0.66,0.61],["l",0.66,0.61,0.713,0.61],["l",0.713,0.61,0.713,0.685],["l",0.713,0.685,0.66,0.685],["b",0.66,0.685,0.754,0.685,0.754,0.78,0.66,0.78],["l",0.66,0.78,0.66,0.935],["r",0.645,0.935,0.03,0.03],["d",0.26,0.365,0.715,0.365],["l",0.34,0.61,0.34,0.935]],"active":true},{"id":"builtin:disjoncteur-2p","slug":"disjoncteur-2p","name":"Disjoncteur 2P","category":"Protection","paths":[["r",0.325,0.035,0.03,0.03],["l",0.34,0.065,0.34,0.18],["l",0.32,0.16,0.36,0.2],["l",0.36,0.16,0.32,0.2],["l",0.265,0.235,0.34,0.43],["l",0.34,0.43,0.34,0.61],["l",0.34,0.61,0.393,0.61],["l",0.393,0.61,0.393,0.685],["l",0.393,0.685,0.34,0.685],["b",0.34,0.685,0.434,0.685,0.434,0.78,0.34,0.78],["l",0.34,0.78,0.34,0.935],["r",0.325,0.935,0.03,0.03],["r",0.645,0.035,0.03,0.03],["l",0.66,0.065,0.66,0.18],["l",0.64,0.16,0.68,0.2],["l",0.68,0.16,0.64,0.2],["l",0.585,0.235,0.66,0.43],["l",0.66,0.43,0.66,0.61],["l",0.66,0.61,0.713,0.61],["l",0.713,0.61,0.713,0.685],["l",0.713,0.685,0.66,0.685],["b",0.66,0.685,0.754,0.685,0.754,0.78,0.66,0.78],["l",0.66,0.78,0.66,0.935],["r",0.645,0.935,0.03,0.03],["d",0.26,0.365,0.715,0.365]],"active":true},{"id":"builtin:disjoncteur-diff-2p","slug":"disjoncteur-diff-2p","name":"Disjoncteur différentiel 2P","category":"Protection","paths":[["r",0.325,0.035,0.03,0.03],["l",0.34,0.065,0.34,0.18],["l",0.32,0.16,0.36,0.2],["l",0.36,0.16,0.32,0.2],["l",0.265,0.235,0.34,0.43],["l",0.34,0.43,0.34,0.61],["l",0.34,0.61,0.393,0.61],["l",0.393,0.61,0.393,0.685],["l",0.393,0.685,0.34,0.685],["b",0.34,0.685,0.434,0.685,0.434,0.78,0.34,0.78],["l",0.34,0.78,0.34,0.935],["r",0.325,0.935,0.03,0.03],["r",0.645,0.035,0.03,0.03],["l",0.66,0.065,0.66,0.18],["l",0.64,0.16,0.68,0.2],["l",0.68,0.16,0.64,0.2],["l",0.585,0.235,0.66,0.43],["l",0.66,0.43,0.66,0.61],["l",0.66,0.61,0.713,0.61],["l",0.713,0.61,0.713,0.685],["l",0.713,0.685,0.66,0.685],["b",0.66,0.685,0.754,0.685,0.754,0.78,0.66,0.78],["l",0.66,0.78,0.66,0.935],["r",0.645,0.935,0.03,0.03],["d",0.26,0.365,0.715,0.365],["d",0.22,0.33,0.78,0.33],["d",0.22,0.33,0.22,0.82],["d",0.22,0.82,0.78,0.82],["d",0.22,0.55,0.78,0.55],["d",0.22,0.73,0.78,0.73],["e",0.5,0.56,0.265,0.052]],"active":true},{"id":"builtin:disjoncteur-3p","slug":"disjoncteur-3p","name":"Disjoncteur 3P","category":"Protection","paths":[["r",0.205,0.035,0.03,0.03],["l",0.22,0.065,0.22,0.18],["l",0.2,0.16,0.24,0.2],["l",0.24,0.16,0.2,0.2],["l",0.145,0.235,0.22,0.43],["l",0.22,0.43,0.22,0.61],["l",0.22,0.61,0.273,0.61],["l",0.273,0.61,0.273,0.685],["l",0.273,0.685,0.22,0.685],["b",0.22,0.685,0.314,0.685,0.314,0.78,0.22,0.78],["l",0.22,0.78,0.22,0.935],["r",0.205,0.935,0.03,0.03],["r",0.485,0.035,0.03,0.03],["l",0.5,0.065,0.5,0.18],["l",0.48,0.16,0.52,0.2],["l",0.52,0.16,0.48,0.2],["l",0.425,0.235,0.5,0.43],["l",0.5,0.43,0.5,0.61],["l",0.5,0.61,0.553,0.61],["l",0.553,0.61,0.553,0.685],["l",0.553,0.685,0.5,0.685],["b",0.5,0.685,0.594,0.685,0.594,0.78,0.5,0.78],["l",0.5,0.78,0.5,0.935],["r",0.485,0.935,0.03,0.03],["r",0.765,0.035,0.03,0.03],["l",0.78,0.065,0.78,0.18],["l",0.76,0.16,0.8,0.2],["l",0.8,0.16,0.76,0.2],["l",0.705,0.235,0.78,0.43],["l",0.78,0.43,0.78,0.61],["l",0.78,0.61,0.833,0.61],["l",0.833,0.61,0.833,0.685],["l",0.833,0.685,0.78,0.685],["b",0.78,0.685,0.874,0.685,0.874,0.78,0.78,0.78],["l",0.78,0.78,0.78,0.935],["r",0.765,0.935,0.03,0.03],["d",0.14,0.365,0.835,0.365]],"active":true},{"id":"builtin:disjoncteur-diff-3p","slug":"disjoncteur-diff-3p","name":"Disjoncteur différentiel 3P","category":"Protection","paths":[["r",0.205,0.035,0.03,0.03],["l",0.22,0.065,0.22,0.18],["l",0.2,0.16,0.24,0.2],["l",0.24,0.16,0.2,0.2],["l",0.145,0.235,0.22,0.43],["l",0.22,0.43,0.22,0.61],["l",0.22,0.61,0.273,0.61],["l",0.273,0.61,0.273,0.685],["l",0.273,0.685,0.22,0.685],["b",0.22,0.685,0.314,0.685,0.314,0.78,0.22,0.78],["l",0.22,0.78,0.22,0.935],["r",0.205,0.935,0.03,0.03],["r",0.485,0.035,0.03,0.03],["l",0.5,0.065,0.5,0.18],["l",0.48,0.16,0.52,0.2],["l",0.52,0.16,0.48,0.2],["l",0.425,0.235,0.5,0.43],["l",0.5,0.43,0.5,0.61],["l",0.5,0.61,0.553,0.61],["l",0.553,0.61,0.553,0.685],["l",0.553,0.685,0.5,0.685],["b",0.5,0.685,0.594,0.685,0.594,0.78,0.5,0.78],["l",0.5,0.78,0.5,0.935],["r",0.485,0.935,0.03,0.03],["r",0.765,0.035,0.03,0.03],["l",0.78,0.065,0.78,0.18],["l",0.76,0.16,0.8,0.2],["l",0.8,0.16,0.76,0.2],["l",0.705,0.235,0.78,0.43],["l",0.78,0.43,0.78,0.61],["l",0.78,0.61,0.833,0.61],["l",0.833,0.61,0.833,0.685],["l",0.833,0.685,0.78,0.685],["b",0.78,0.685,0.874,0.685,0.874,0.78,0.78,0.78],["l",0.78,0.78,0.78,0.935],["r",0.765,0.935,0.03,0.03],["d",0.14,0.365,0.835,0.365],["d",0.1,0.33,0.9,0.33],["d",0.1,0.33,0.1,0.82],["d",0.1,0.82,0.9,0.82],["d",0.1,0.55,0.9,0.55],["d",0.1,0.73,0.9,0.73],["e",0.5,0.56,0.385,0.052]],"active":true},{"id":"builtin:disjoncteur-4p","slug":"disjoncteur-4p","name":"Disjoncteur 4P","category":"Protection","paths":[["r",0.135,0.035,0.03,0.03],["l",0.15,0.065,0.15,0.18],["l",0.13,0.16,0.17,0.2],["l",0.17,0.16,0.13,0.2],["l",0.075,0.235,0.15,0.43],["l",0.15,0.43,0.15,0.61],["l",0.15,0.61,0.203,0.61],["l",0.203,0.61,0.203,0.685],["l",0.203,0.685,0.15,0.685],["b",0.15,0.685,0.244,0.685,0.244,0.78,0.15,0.78],["l",0.15,0.78,0.15,0.935],["r",0.135,0.935,0.03,0.03],["r",0.368,0.035,0.03,0.03],["l",0.383,0.065,0.383,0.18],["l",0.363,0.16,0.403,0.2],["l",0.403,0.16,0.363,0.2],["l",0.308,0.235,0.383,0.43],["l",0.383,0.43,0.383,0.61],["l",0.383,0.61,0.436,0.61],["l",0.436,0.61,0.436,0.685],["l",0.436,0.685,0.383,0.685],["b",0.383,0.685,0.477,0.685,0.477,0.78,0.383,0.78],["l",0.383,0.78,0.383,0.935],["r",0.368,0.935,0.03,0.03],["r",0.602,0.035,0.03,0.03],["l",0.617,0.065,0.617,0.18],["l",0.597,0.16,0.637,0.2],["l",0.637,0.16,0.597,0.2],["l",0.542,0.235,0.617,0.43],["l",0.617,0.43,0.617,0.61],["l",0.617,0.61,0.67,0.61],["l",0.67,0.61,0.67,0.685],["l",0.67,0.685,0.617,0.685],["b",0.617,0.685,0.711,0.685,0.711,0.78,0.617,0.78],["l",0.617,0.78,0.617,0.935],["r",0.602,0.935,0.03,0.03],["r",0.835,0.035,0.03,0.03],["l",0.85,0.065,0.85,0.18],["l",0.83,0.16,0.87,0.2],["l",0.87,0.16,0.83,0.2],["l",0.775,0.235,0.85,0.43],["l",0.85,0.43,0.85,0.61],["l",0.85,0.61,0.903,0.61],["l",0.903,0.61,0.903,0.685],["l",0.903,0.685,0.85,0.685],["b",0.85,0.685,0.944,0.685,0.944,0.78,0.85,0.78],["l",0.85,0.78,0.85,0.935],["r",0.835,0.935,0.03,0.03],["d",0.07,0.365,0.905,0.365]],"active":true},{"id":"builtin:disjoncteur-diff-4p","slug":"disjoncteur-diff-4p","name":"Disjoncteur différentiel 4P","category":"Protection","paths":[["r",0.135,0.035,0.03,0.03],["l",0.15,0.065,0.15,0.18],["l",0.13,0.16,0.17,0.2],["l",0.17,0.16,0.13,0.2],["l",0.075,0.235,0.15,0.43],["l",0.15,0.43,0.15,0.61],["l",0.15,0.61,0.203,0.61],["l",0.203,0.61,0.203,0.685],["l",0.203,0.685,0.15,0.685],["b",0.15,0.685,0.244,0.685,0.244,0.78,0.15,0.78],["l",0.15,0.78,0.15,0.935],["r",0.135,0.935,0.03,0.03],["r",0.368,0.035,0.03,0.03],["l",0.383,0.065,0.383,0.18],["l",0.363,0.16,0.403,0.2],["l",0.403,0.16,0.363,0.2],["l",0.308,0.235,0.383,0.43],["l",0.383,0.43,0.383,0.61],["l",0.383,0.61,0.436,0.61],["l",0.436,0.61,0.436,0.685],["l",0.436,0.685,0.383,0.685],["b",0.383,0.685,0.477,0.685,0.477,0.78,0.383,0.78],["l",0.383,0.78,0.383,0.935],["r",0.368,0.935,0.03,0.03],["r",0.602,0.035,0.03,0.03],["l",0.617,0.065,0.617,0.18],["l",0.597,0.16,0.637,0.2],["l",0.637,0.16,0.597,0.2],["l",0.542,0.235,0.617,0.43],["l",0.617,0.43,0.617,0.61],["l",0.617,0.61,0.67,0.61],["l",0.67,0.61,0.67,0.685],["l",0.67,0.685,0.617,0.685],["b",0.617,0.685,0.711,0.685,0.711,0.78,0.617,0.78],["l",0.617,0.78,0.617,0.935],["r",0.602,0.935,0.03,0.03],["r",0.835,0.035,0.03,0.03],["l",0.85,0.065,0.85,0.18],["l",0.83,0.16,0.87,0.2],["l",0.87,0.16,0.83,0.2],["l",0.775,0.235,0.85,0.43],["l",0.85,0.43,0.85,0.61],["l",0.85,0.61,0.903,0.61],["l",0.903,0.61,0.903,0.685],["l",0.903,0.685,0.85,0.685],["b",0.85,0.685,0.944,0.685,0.944,0.78,0.85,0.78],["l",0.85,0.78,0.85,0.935],["r",0.835,0.935,0.03,0.03],["d",0.07,0.365,0.905,0.365],["d",0.03,0.33,0.97,0.33],["d",0.03,0.33,0.03,0.82],["d",0.03,0.82,0.97,0.82],["d",0.03,0.55,0.97,0.55],["d",0.03,0.73,0.97,0.73],["e",0.5,0.56,0.455,0.052]],"active":true},{"id":"builtin:disjoncteur-moteur-3p","slug":"disjoncteur-moteur-3p","name":"Disjoncteur moteur 3P","category":"Protection","paths":[["r",0.205,0.035,0.03,0.03],["l",0.22,0.065,0.22,0.18],["l",0.2,0.16,0.24,0.2],["l",0.24,0.16,0.2,0.2],["l",0.145,0.235,0.22,0.43],["l",0.22,0.43,0.22,0.61],["l",0.22,0.61,0.273,0.61],["l",0.273,0.61,0.273,0.685],["l",0.273,0.685,0.22,0.685],["b",0.22,0.685,0.314,0.685,0.314,0.78,0.22,0.78],["l",0.22,0.78,0.22,0.935],["r",0.205,0.935,0.03,0.03],["r",0.485,0.035,0.03,0.03],["l",0.5,0.065,0.5,0.18],["l",0.48,0.16,0.52,0.2],["l",0.52,0.16,0.48,0.2],["l",0.425,0.235,0.5,0.43],["l",0.5,0.43,0.5,0.61],["l",0.5,0.61,0.553,0.61],["l",0.553,0.61,0.553,0.685],["l",0.553,0.685,0.5,0.685],["b",0.5,0.685,0.594,0.685,0.594,0.78,0.5,0.78],["l",0.5,0.78,0.5,0.935],["r",0.485,0.935,0.03,0.03],["r",0.765,0.035,0.03,0.03],["l",0.78,0.065,0.78,0.18],["l",0.76,0.16,0.8,0.2],["l",0.8,0.16,0.76,0.2],["l",0.705,0.235,0.78,0.43],["l",0.78,0.43,0.78,0.61],["l",0.78,0.61,0.833,0.61],["l",0.833,0.61,0.833,0.685],["l",0.833,0.685,0.78,0.685],["b",0.78,0.685,0.874,0.685,0.874,0.78,0.78,0.78],["l",0.78,0.78,0.78,0.935],["r",0.765,0.935,0.03,0.03],["d",0.14,0.365,0.835,0.365],["r",0.11,0.62,0.78,0.27],["r",0.14,0.72,0.16,0.12],["l",0.175,0.815,0.21,0.75],["l",0.21,0.75,0.228,0.79],["l",0.228,0.79,0.264,0.73],["r",0.42,0.72,0.16,0.12],["l",0.455,0.815,0.49,0.75],["l",0.49,0.75,0.508,0.79],["l",0.508,0.79,0.544,0.73],["r",0.7,0.72,0.16,0.12],["l",0.735,0.815,0.77,0.75],["l",0.77,0.75,0.788,0.79],["l",0.788,0.79,0.824,0.73],["d",0.11,0.35,0.89,0.35]],"active":true},{"id":"builtin:contact-no","slug":"contact-no","name":"Contact NO (schéma électrique)","category":"Commande","paths":[["r",0.47,0.03,0.06,0.055],["l",0.5,0.085,0.5,0.3],["l",0.5,0.3,0.38,0.68],["l",0.5,0.73,0.5,0.915],["r",0.47,0.915,0.06,0.055],["l",0.47,0.73,0.53,0.73]],"active":true},{"id":"builtin:contact-nf","slug":"contact-nf","name":"Contact NF (schéma électrique)","category":"Commande","paths":[["r",0.47,0.03,0.06,0.055],["l",0.5,0.085,0.5,0.3],["l",0.5,0.3,0.38,0.69],["l",0.38,0.69,0.5,0.73],["l",0.5,0.73,0.5,0.915],["r",0.47,0.915,0.06,0.055],["l",0.36,0.42,0.55,0.42]],"active":true},{"id":"builtin:bobine","slug":"bobine","name":"Bobine relais","category":"Commande","paths":[["l",0.5,0,0.5,0.25],["r",0.2,0.25,0.6,0.5],["l",0.5,0.75,0.5,1]],"active":true},{"id":"builtin:moteur","slug":"moteur","name":"Moteur","category":"Puissance","paths":[["c",0.5,0.5,0.43],["t",0.5,0.56,"M"]],"active":true},{"id":"builtin:transformateur","slug":"transformateur","name":"Transformateur","category":"Puissance","paths":[["c",0.3,0.35,0.2],["c",0.3,0.65,0.2],["l",0.56,0.1,0.56,0.9],["c",0.8,0.35,0.18],["c",0.8,0.65,0.18]],"active":true},{"id":"builtin:voyant","slug":"voyant","name":"Voyant lumineux","category":"Signalisation","paths":[["c",0.5,0.5,0.4],["l",0.25,0.25,0.75,0.75],["l",0.25,0.75,0.75,0.25]],"active":true},{"id":"builtin:terre","slug":"terre","name":"Terre de protection","category":"Repérage","paths":[["l",0.5,0,0.5,0.5],["l",0.1,0.5,0.9,0.5],["l",0.25,0.7,0.75,0.7],["l",0.4,0.9,0.6,0.9]],"active":true},{"id":"builtin:bornier","slug":"bornier","name":"Borne","category":"Repérage","paths":[["l",0,0.5,1,0.5],["c",0.5,0.5,0.28]],"active":true},{"id":"builtin:arret-urgence","slug":"arret-urgence","name":"Arrêt d'urgence","category":"Commande","paths":[["c",0.5,0.5,0.43],["l",0.23,0.23,0.77,0.77],["l",0.77,0.23,0.23,0.77]],"active":true}];
const decode=s=>{try{const a=typeof s==='string'&&s.startsWith(PREFIX)?JSON.parse(s.slice(PREFIX.length)):null;return Array.isArray(a)?a:null}catch{return null}};
const isFolioRecord=o=>o.k==='extra-folio'||o.k==='extra-ink';
function validCartouche(crop){
 return Array.isArray(crop)&&crop.length===4&&crop.every(v=>Number.isFinite(v)&&v>=0&&v<=1)
  &&crop[0]<crop[2]&&crop[1]<crop[3];
}
function extraFolios(rows,count){
 const found=new Map();
 for(const row of rows){
  for(const folio of decode(row.content)||[]){
   if(folio.k!=='extra-folio'||typeof folio.id!=='string'||!Number.isInteger(row.page)||row.page<1||row.page>count||
      !Number.isInteger(folio.after)||folio.after<0||folio.after>count||
      (folio.crop!=null&&!validCartouche(folio.crop)))continue;
   found.set(folio.id,{...folio,source:row.page,author:row.author_id,visibility:row.visibility});
  }
 }
 return [...found.values()].sort((a,b)=>a.after-b.after||String(a.created).localeCompare(String(b.created))||a.id.localeCompare(b.id));
}
function folioSequence(count,extras){
 const pages=[];
 let index=0;
 for(let number=0;number<=count;number++){
  if(number)pages.push({number});
  while(extras[index]?.after===number){
   const folio=extras[index++];
   pages.push({number:folio.source,extra:folio.id});
  }
 }
 return pages;
}
function folioInk(content,extra){
 return extra?content.filter(o=>o.k==='extra-ink'&&o.folio===extra&&Array.isArray(o.items)).flatMap(o=>o.items):content.filter(o=>!isFolioRecord(o));
}
function paintCartouche(ctx,source,crop,w,h){
 const [x,y,right,bottom]=crop,dw=right-x,dh=bottom-y;
 ctx.fillStyle='#fff';ctx.fillRect(0,0,w,h);
 ctx.drawImage(source,x*source.width,y*source.height,dw*source.width,dh*source.height,x*w,y*h,dw*w,dh*h);
}
function arrowBox(o,w,h){
 const x=o.x*w,y=o.y*h,size=Math.max(12,w*.026);
 return {x,y,size,label:'→ '+(o.extra?'Folio ajouté':o.folio||'Page '+o.target)};
}
function drawArrow(ctx,o,w,h){
 const {x,y,size,label}=arrowBox(o,w,h);
 ctx.font='bold '+size+'px sans-serif';ctx.textBaseline='middle';
 ctx.fillStyle=o.color||'#30343a';ctx.fillText(label,x,y);
}
function textSize(o,width){return Math.max(MIN_TEXT_SIZE,width*(o.fontSize||.025))}
function textAngle(o){return (o.rotation||0)*Math.PI/180}
function setTextFont(ctx,size){ctx.font='bold '+size+'px sans-serif';ctx.textBaseline='middle'}
const photoDataLimit=400000;
function photoAsset(cache,source){
 if(cache.has(source))return cache.get(source);
 if(typeof source!=='string'||source.length>photoDataLimit||!/^data:image\/jpeg;base64,[a-z0-9+/=]+$/i.test(source))return null;
 const image=new Image(),asset={image:null,ready:null};
 asset.ready=new Promise((resolve,reject)=>{
  image.onload=()=>{asset.image=image;resolve(image)};
  image.onerror=()=>reject(Error('Une photo du folio est illisible.'));
  image.src=source;
 });
 cache.set(source,asset);
 return asset;
}
async function preparePhoto(file){
 const url=URL.createObjectURL(file),image=new Image(),canvas=E('canvas');
 try{
  await new Promise((resolve,reject)=>{
   image.onload=resolve;image.onerror=()=>reject(Error('Photo illisible. Essaie une photo en JPEG ou PNG.'));
   image.src=url;
  });
  const {naturalWidth:width,naturalHeight:height}=image,ratio=width/height;
  let scale=Math.min(1,1800/Math.max(width,height));
  for(let attempt=0;attempt<7;attempt++){
   canvas.width=Math.max(1,Math.round(width*scale));canvas.height=Math.max(1,Math.round(height*scale));
   const ctx=canvas.getContext('2d',{alpha:false});
   ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
   ctx.drawImage(image,0,0,canvas.width,canvas.height);
   const source=canvas.toDataURL('image/jpeg',.84);
   if(source.startsWith('data:image/jpeg;base64,')&&source.length<=photoDataLimit)return {source,ratio};
   scale*=.78;
  }
  throw Error('Cette photo est trop volumineuse.');
 }finally{URL.revokeObjectURL(url);canvas.width=canvas.height=0}
}
function drawPhoto(ctx,o,w,h,photos){
 const image=photos?.get(o.source)?.image;
 if(!image)return;
 const rotation=o.rotation||0;
 const boxWidth=o.w*w,boxHeight=o.h*h;
 const quarterTurn=rotation%180!==0;
 const width=quarterTurn?boxHeight:boxWidth,height=quarterTurn?boxWidth:boxHeight;
 ctx.translate(o.x*w,o.y*h);
 ctx.rotate(rotation*Math.PI/180);
 ctx.drawImage(image,-width/2,-height/2,width,height);
}
function draw(ctx,list,w,h,photos){for(const o of list){ctx.save();ctx.lineJoin=ctx.lineCap='round';if(o.k==='white'){ctx.fillStyle='#fff';ctx.fillRect(Math.min(o.x,o.x2)*w,Math.min(o.y,o.y2)*h,Math.abs(o.x2-o.x)*w,Math.abs(o.y2-o.y)*h)}else if(o.k==='text'){ctx.fillStyle=o.color||'#30343a';setTextFont(ctx,textSize(o,w));ctx.translate(o.x*w,o.y*h);ctx.rotate(textAngle(o));ctx.fillText(o.text||'',0,0)}else if(o.k==='photo'){drawPhoto(ctx,o,w,h,photos)}else if(o.k==='folio-arrow'){drawArrow(ctx,o,w,h)}else if(o.k==='bubble'){drawBubble(ctx,o,w,h)}else if(o.k==='symbol'){renderSym(ctx,o,w,h)}else{ctx.strokeStyle=o.color||'#333';ctx.lineWidth=Math.max(1,w*(o.width||.003));if(o.k==='highlight'){ctx.globalAlpha=.35;ctx.strokeStyle=o.color||'#efc400'}ctx.beginPath();if(o.k==='pen'||o.k==='highlight'){(o.pts||[]).forEach((p,i)=>i?ctx.lineTo(p[0]*w,p[1]*h):ctx.moveTo(p[0]*w,p[1]*h))}else{ctx.moveTo(o.x*w,o.y*h);ctx.lineTo(o.x2*w,o.y2*h)}ctx.stroke()}ctx.restore()}}

function bubbleBaseSize(width){return Math.max(9,width*.032)}
function bubbleTextSize(o,width){
 if(Number.isFinite(o.bubbleFontSize)&&o.bubbleFontSize>0)return Math.max(MIN_TEXT_SIZE,width*o.bubbleFontSize);
 return bubbleBaseSize(width)*clamp(o.bubbleScale||1,.65,1.7);
}
function layoutBubbleText(ctx,text,w,size,scale,pad=size*.55){
 const step=size*1.25,limit=Math.min(w*.66,Math.max(size*6,w*.34*scale)),lines=[];
 ctx.font='600 '+size+'px sans-serif';
 let line='';
 for(const word of String(text||'').trim().split(/\s+/)){
  for(const char of (line?' ':'')+word){
   if(line&&ctx.measureText(line+char).width>limit){
    const space=line.lastIndexOf(' ');
    if(space>0){lines.push(line.slice(0,space));line=line.slice(space+1)}
    else{lines.push(line);line=''}
   }
   line+=char;
  }
 }
 if(line.trim())lines.push(line.trim());
 const width=Math.max(size*2,...lines.map(value=>ctx.measureText(value).width))+pad*2;
 return {width,height:lines.length*step+pad*2,lines,step,pad};
}
function bubbleBox(ctx,o,w,h){
 const baseSize=bubbleBaseSize(w),scale=clamp(o.bubbleScale||1,.65,1.7);
 const ax=clamp(o.x)*w,ay=clamp(o.y)*h;
 const customSize=Number.isFinite(o.bubbleFontSize)&&o.bubbleFontSize>0;
 const padding=customSize?baseSize*scale*.55:undefined;
 let size=bubbleTextSize(o,w),layout=layoutBubbleText(ctx,o.text,w,size,scale,padding);
 while(layout.height>h-4&&size>5){
  size=Math.max(5,size*.85);layout=layoutBubbleText(ctx,o.text,w,size,scale,padding);
 }
 const {width,height,lines,step,pad}=layout;
 const offset=Number.isFinite(o.leaderLength)?clamp(o.leaderLength,0,.24)*w:baseSize*.85;
 const adjusted=o.leaderLength!=null||scale!==1;
 const left=adjusted&&ax+offset+width>w-2&&ax> w-ax;
 const below=adjusted&&ay-height-offset<2&&ay<h-ay;
 const x=clamp(left?ax-width-offset:ax+offset,2,Math.max(2,w-width-2));
 const y=clamp(below?ay+offset:ay-height-offset,2,Math.max(2,h-height-2));
 const endX=clamp(ax,x+pad,x+width-pad),endY=clamp(ay,y+pad,y+height-pad);
 return {ax,ay,x,y,width,height,lines,step,pad,baseSize,endX,endY};
}
function drawBubble(ctx,o,w,h){
 const {ax,ay,x,y,width,height,lines,step,pad,baseSize,endX,endY}=bubbleBox(ctx,o,w,h);
 ctx.strokeStyle='#815914';ctx.fillStyle='#fff4cf';ctx.lineWidth=Math.max(1,baseSize*.08);
 ctx.beginPath();ctx.moveTo(ax,ay);ctx.lineTo(endX,endY);ctx.stroke();
 ctx.beginPath();ctx.arc(ax,ay,baseSize*.2,0,Math.PI*2);ctx.fill();ctx.stroke();
 ctx.beginPath();
 if(ctx.roundRect)ctx.roundRect(x,y,width,height,pad);
 else ctx.rect(x,y,width,height);
 ctx.fill();ctx.stroke();
 ctx.fillStyle='#3c2a12';ctx.textBaseline='top';
 lines.forEach((text,i)=>ctx.fillText(text,x+pad,y+pad+i*step));
}

function renderSym(ctx,o,w,h){
const ww=(o.w||.07)*w,hh=(o.h||.09)*h;
ctx.save();ctx.translate(o.x*w,o.y*h);ctx.rotate((o.rotation||0)*Math.PI/180);ctx.strokeStyle=o.color||'#30343a';ctx.fillStyle=ctx.strokeStyle;ctx.lineWidth=o.previewStroke||Math.max(1.5,ww*.032);ctx.lineCap='round';
for(const p of (Array.isArray(o.paths)?o.paths:[])){if(!Array.isArray(p))continue;let [t,a,b,c,d]=p;ctx.beginPath();
if(t==='l'){ctx.moveTo((a-.5)*ww,(b-.5)*hh);ctx.lineTo((c-.5)*ww,(d-.5)*hh);ctx.stroke()}
if(t==='r')ctx.strokeRect((a-.5)*ww,(b-.5)*hh,c*ww,d*hh);
if(t==='c'){ctx.arc((a-.5)*ww,(b-.5)*hh,c*Math.min(ww,hh),0,Math.PI*2);ctx.stroke()}
if(t==='t'){ctx.font='bold '+(Number(p[4])>0?Math.max(1,ww*Number(p[4])):Math.max(9,ww*.3))+'px sans-serif';ctx.textAlign='center';ctx.fillText(String(c||''),(a-.5)*ww,(b-.5)*hh)}
if(t==='b'){ctx.moveTo((a-.5)*ww,(b-.5)*hh);ctx.bezierCurveTo((c-.5)*ww,(d-.5)*hh,(p[5]-.5)*ww,(p[6]-.5)*hh,(p[7]-.5)*ww,(p[8]-.5)*hh);ctx.stroke()}
if(t==='d'){ctx.save();ctx.setLineDash([Math.max(3,ww*.045),Math.max(3,ww*.034)]);ctx.moveTo((a-.5)*ww,(b-.5)*hh);ctx.lineTo((c-.5)*ww,(d-.5)*hh);ctx.stroke();ctx.restore()}
if(t==='e'){ctx.ellipse((a-.5)*ww,(b-.5)*hh,c*ww,d*hh,0,0,Math.PI*2);ctx.stroke()}

}ctx.restore()}
function canvasPng(canvas){
 return new Promise((resolve,reject)=>canvas.toBlob(blob=>{
  if(blob)resolve(blob);
  else reject(Error('Impossible de créer une image des annotations.'));
 },'image/png'));
}

async function appendComments(pdf,notes){
 if(!notes.length)return;
 const canvas=E('canvas'),width=595,height=842,scale=2;
 canvas.width=width*scale;canvas.height=height*scale;
 const ctx=canvas.getContext('2d');
 ctx.scale(scale,scale);
 const margin=42,lineHeight=17,bodyFont='12px sans-serif';
 let y=0;
 function startPage(){
  ctx.fillStyle='#fff';ctx.fillRect(0,0,width,height);
  ctx.fillStyle='#30343a';ctx.font='bold 19px sans-serif';
  ctx.fillText('Commentaires partagés',margin,margin);
  ctx.font=bodyFont;y=margin+33;
 }
 async function finishPage(){
  const image=await pdf.embedPng(await (await canvasPng(canvas)).arrayBuffer());
  pdf.addPage([width,height]).drawImage(image,{x:0,y:0,width,height});
 }
 startPage();
 try{
  for(const note of notes){
   const prefix='Page '+note.page;
   const content=note.content.trim();
   for(const paragraph of (prefix+' · '+content).split(/\r?\n/)){
    let line='';
    for(const char of paragraph){
     if(line&&ctx.measureText(line+char).width>width-2*margin){
      if(y>height-margin){await finishPage();startPage()}
      ctx.fillText(line,margin,y);y+=lineHeight;line='';
     }
     line+=char;
    }
    if(y>height-margin){await finishPage();startPage()}
    ctx.fillText(line,margin,y);y+=lineHeight;
   }
   y+=8;
  }
  await finishPage();
 }finally{canvas.width=0;canvas.height=0}
}

function addExportedArrow(output,source,arrow,viewport,w,h,ctx,destination){
 const mark=arrowBox(arrow,w,h),factor=viewport.width/w;
 ctx.font='bold '+mark.size+'px sans-serif';
 const [ax,ay]=viewport.convertToPdfPoint(mark.x*factor,(mark.y-mark.size/2)*factor);
 const [bx,by]=viewport.convertToPdfPoint((mark.x+ctx.measureText(mark.label).width)*factor,(mark.y+mark.size/2)*factor);
 const link=output.context.obj({
  Type:'Annot',Subtype:'Link',Border:[0,0,0],
  Rect:[Math.min(ax,bx),Math.min(ay,by),Math.max(ax,bx),Math.max(ay,by)],
  Dest:[destination.ref,'Fit']
 });
 source.node.addAnnot(output.context.register(link));
}
async function exportCartouche(output,original,extra,viewport,index){
 if(!extra.crop)return output.insertPage(index,[viewport.width,viewport.height]);
 const [x,y,right,bottom]=extra.crop;
 const first=viewport.convertToPdfPoint(x*viewport.width,y*viewport.height);
 const last=viewport.convertToPdfPoint(right*viewport.width,bottom*viewport.height);
 const box={left:Math.min(first[0],last[0]),right:Math.max(first[0],last[0]),bottom:Math.min(first[1],last[1]),top:Math.max(first[1],last[1])};
 const embedded=await output.embedPage(original,box);
 const destination=output.insertPage(index,[viewport.width,viewport.height]);
 const [vx,vy]=viewport.convertToViewportPoint(box.left,box.bottom);
 const [cos,sin]=viewport.transform,scale=Math.hypot(cos,sin);
 destination.drawPage(embedded,{x:vx,y:viewport.height-vy,width:embedded.width*scale,height:embedded.height*scale,rotate:window.PDFLib.radians(Math.atan2(-sin,cos))});
 return destination;
}
async function paintExportedCorrections(output,destination,objects,viewport,referenceWidth,resolveArrow){
 if(!objects.length)return;
 const photos=new Map();
 await Promise.all(objects.filter(o=>o.k==='photo').map(o=>{
  const asset=photoAsset(photos,o.source);
  if(!asset)throw Error('Une photo du folio est illisible.');
  return asset.ready;
 }));
 const w=referenceWidth,h=w*viewport.height/viewport.width;
 const scale=Math.min(3,3600/Math.max(w,h),Math.sqrt(9000000/(w*h)));
 const canvas=E('canvas');
 canvas.width=Math.max(1,Math.round(w*scale));canvas.height=Math.max(1,Math.round(h*scale));
 try{
  const ctx=canvas.getContext('2d');
  ctx.scale(canvas.width/w,canvas.height/h);
  draw(ctx,objects,w,h,photos);
  const image=await output.embedPng(await (await canvasPng(canvas)).arrayBuffer());
  const [x,y]=viewport.convertToPdfPoint(0,viewport.height);
  const [rightX,rightY]=viewport.convertToPdfPoint(viewport.width,viewport.height);
  const [topX,topY]=viewport.convertToPdfPoint(0,0);
  destination.drawImage(image,{x,y,width:Math.hypot(rightX-x,rightY-y),height:Math.hypot(topX-x,topY-y),
   rotate:window.PDFLib.radians(Math.atan2(rightY-y,rightX-x))});
  for(const arrow of objects.filter(o=>o.k==='folio-arrow')){
   const target=resolveArrow(arrow);
   if(target)addExportedArrow(output,destination,arrow,viewport,w,h,ctx,target);
  }
 }finally{canvas.width=0;canvas.height=0}
}
async function exportCorrections(bytes,rows,referenceWidth){
 if(!window.PDFLib||!window.pdfjsLib)throw Error('Les outils PDF sont indisponibles.');
 const output=await window.PDFLib.PDFDocument.load(bytes);
 const originals=output.getPages(),pageCount=originals.length,drawings=new Map(),notes=[];
 for(const row of rows){
  const number=Number(row.page);
  if(!Number.isInteger(number)||number<1||number>pageCount||typeof row.content!=='string')continue;
  if(row.content.startsWith(PREFIX)){
   const content=decode(row.content);
   if(content?.length)drawings.set(number,[...(drawings.get(number)||[]),...content]);
  }else if(row.content.trim())notes.push({page:number,content:row.content});
 }
 const extras=extraFolios(rows,pageCount);
 if(!drawings.size&&!notes.length)throw Error('Aucune correction partagée à exporter.');
 if(drawings.size){
  window.pdfjsLib.GlobalWorkerOptions.workerSrc=new URL('pdf.worker.min.js',location.href).href;
  const task=window.pdfjsLib.getDocument({data:bytes.slice(0)});
  try{
   const input=await task.promise,extraPages=new Map(),pageViews=new Map(),positions=new Map();
   const sequence=folioSequence(pageCount,extras),byId=new Map(extras.map(folio=>[folio.id,folio]));
   async function viewportFor(number){
    if(!pageViews.has(number))pageViews.set(number,(await input.getPage(number)).getViewport({scale:1}));
    return pageViews.get(number);
   }
   for(const [index,entry] of sequence.entries()){
    if(!entry.extra){positions.set(entry.number,index+1);continue}
    const view=await viewportFor(entry.number);
    const destination=await exportCartouche(output,originals[entry.number-1],byId.get(entry.extra),view,index);
    extraPages.set(entry.extra,destination);
   }
   const resolveArrow=arrow=>arrow.extra?extraPages.get(arrow.extra):originals[arrow.target-1];
   for(const [number,objects] of drawings){
    const viewport=await viewportFor(number);
    await paintExportedCorrections(output,originals[number-1],folioInk(objects,null),viewport,referenceWidth,resolveArrow);
   }
   for(const extra of extras){
    const {width,height}=await viewportFor(extra.source);
    const view={width,height,convertToPdfPoint:(x,y)=>[x,height-y]};
    await paintExportedCorrections(output,extraPages.get(extra.id),folioInk(drawings.get(extra.source)||[],extra.id),view,referenceWidth,resolveArrow);
   }
   for(const note of notes)note.page=positions.get(note.page)||note.page;
  }finally{await task.destroy()}
 }
 await appendComments(output,notes.sort((a,b)=>a.page-b.page));
 return output.save();
}

function translateObject(o,dx,dy){o.x=clamp(o.x+dx);o.y=clamp(o.y+dy);if(o.x2!==undefined)o.x2=clamp(o.x2+dx);if(o.y2!==undefined)o.y2=clamp(o.y2+dy);if(o.pts)o.pts=o.pts.map(p=>[clamp(p[0]+dx),clamp(p[1]+dy)])}
function hit(o,x,y,w,h,zoom,ctx){
 const tolerance=14/zoom,px=x*w,py=y*h;
 if(o.k==='photo')return Math.abs(px-o.x*w)<=o.w*w/2+tolerance&&Math.abs(py-o.y*h)<=o.h*h/2+tolerance;
 if(o.k==='symbol'){
  const angle=-(o.rotation||0)*Math.PI/180,dx=px-o.x*w,dy=py-o.y*h;
  return Math.abs(dx*Math.cos(angle)-dy*Math.sin(angle))<=(o.w||.07)*w/2+tolerance
   && Math.abs(dx*Math.sin(angle)+dy*Math.cos(angle))<=(o.h||.09)*h/2+tolerance;
 }
 if(o.k==='folio-arrow'){
  const arrow=arrowBox(o,w,h);
  ctx.save();ctx.font='bold '+arrow.size+'px sans-serif';const labelWidth=ctx.measureText(arrow.label).width;ctx.restore();
  return px>=arrow.x-tolerance&&px<=arrow.x+labelWidth+tolerance&&Math.abs(py-arrow.y)<=arrow.size/2+tolerance;
 }
 if(o.k==='bubble'){
  const box=bubbleBox(ctx,o,w,h);
  const dx=box.endX-box.ax,dy=box.endY-box.ay,fromX=px-box.ax,fromY=py-box.ay;
  const along=clamp((fromX*dx+fromY*dy)/(dx*dx+dy*dy||1));
  return Math.hypot(fromX-along*dx,fromY-along*dy)<=tolerance||
   (px>=box.x-tolerance&&px<=box.x+box.width+tolerance&&py>=box.y-tolerance&&py<=box.y+box.height+tolerance);
 }
 if(o.k==='text'){
  const size=textSize(o,w),angle=textAngle(o),dx=px-o.x*w,dy=py-o.y*h;
  const along=dx*Math.cos(angle)+dy*Math.sin(angle),across=-dx*Math.sin(angle)+dy*Math.cos(angle);
  ctx.save();setTextFont(ctx,size);const width=ctx.measureText(o.text||'').width;ctx.restore();
  return along>=-tolerance&&along<=width+tolerance&&Math.abs(across)<=size/2+tolerance;
 }
 if(o.k==='white')return px>=Math.min(o.x,o.x2)*w-tolerance&&px<=Math.max(o.x,o.x2)*w+tolerance&&py>=Math.min(o.y,o.y2)*h-tolerance&&py<=Math.max(o.y,o.y2)*h+tolerance;
 const points=o.k==='line'?[[o.x,o.y],[o.x2,o.y2]]:o.pts||[];
 return points.some(([nx,ny],i)=>{
  const [sx,sy]=points[Math.max(0,i-1)],dx=(nx-sx)*w,dy=(ny-sy)*h;
  const x0=px-sx*w,y0=py-sy*h,t=clamp((x0*dx+y0*dy)/(dx*dx+dy*dy||1));
  return Math.hypot(x0-t*dx,y0-t*dy)<=tolerance+(o.width||.003)*w/2;
 });
}
async function open({sb,document:doc,user,docUrl,initialPage=1,initialVisibility='shared',readOnly=false,startAtOriginal=false,downloadOriginal=false,showFolioTools=true,onClose,annotationRows,correctionAuthor='',pdfData,catalogRows,saveAnnotations,refreshAnnotations,refreshCatalog,manageSymbols,isActiveAnnotation=()=>true }){
if(!window.pdfjsLib){alert('Lecteur PDF indisponible.');return}
window.pdfjsLib.GlobalWorkerOptions.workerSrc=new URL('pdf.worker.min.js',location.href).href;
const backdrop=E('div',undefined,'ew-editor-backdrop'),panel=E('div',undefined,'ew-editor-panel'),top=E('header',undefined,'ew-editor-head'),heading=E('div',doc.filename+' · Rév. '+doc.revision,'ew-editor-title'),close=E('button','✕','secondary');
const navigator=E('div',undefined,'ew-editor-pages'),prev=E('button','‹','secondary'),next=E('button','›','secondary'),pageLabel=E('button','Page 1','ew-editor-page-label'),backLink=E('button','↩ Retour','ew-folio-return');
pageLabel.type='button';pageLabel.setAttribute('aria-label','Choisir un folio');prev.setAttribute('aria-label','Folio précédent');next.setAttribute('aria-label','Folio suivant');backLink.setAttribute('aria-label','Retour au folio du renvoi');backLink.disabled=true;
const findToggle=E('button',undefined,'ew-pdf-find-toggle'),findForm=E('form',undefined,'ew-pdf-find');
const findInput=E('input'),findGo=E('button','Chercher'),findPrev=E('button','‹','secondary'),findNext=E('button','›','secondary'),findClose=E('button','×','secondary'),findStatus=E('p');
findToggle.type='button';findToggle.setAttribute('aria-expanded','false');
findToggle.setAttribute('aria-label','Rechercher dans le schéma');findToggle.append(E('span','Rechercher'));
findInput.type='search';findInput.placeholder='Mot ou repère dans le schéma';findInput.maxLength=120;
findInput.setAttribute('aria-label','Mot ou repère dans le schéma');
findGo.type='submit';findPrev.type=findNext.type=findClose.type='button';
findPrev.setAttribute('aria-label','Résultat précédent');findNext.setAttribute('aria-label','Résultat suivant');
findClose.setAttribute('aria-label','Fermer la recherche');
findStatus.className='ew-pdf-find-status';findStatus.setAttribute('role','status');
findForm.hidden=true;findForm.append(findInput,findGo,findPrev,findNext,findClose,findStatus);
let findRun=0,findResults=[],findIndex=-1,activeFind=null,paintedFind=null,jumpingToMatch=false;
const findLayer=E('div',undefined,'ew-pdf-find-layer');findLayer.hidden=true;findLayer.setAttribute('aria-hidden','true');
const pagePicker=E('form',undefined,'ew-folio-picker'),folioLabel=E('label','Aller au '),folioMode=E('select'),folioInput=E('input'),folioGo=E('button','Afficher'),folioCancel=E('button','Fermer','secondary');
folioInput.type='text';folioInput.inputMode='decimal';folioInput.maxLength=30;for(const [value,text]of [['folio','Folio'],['page','Page PDF']]){const option=E('option',text);option.value=value;folioMode.append(option)}folioMode.value='page';folioMode.setAttribute('aria-label','Type de numéro');folioMode.onchange=()=>{pickerModeChosen=true;displayPageLabel(currentFolio)};folioInput.required=true;folioInput.setAttribute('aria-label','Numéro du folio');folioGo.type='submit';folioCancel.type='button';folioLabel.append(folioMode,folioInput);pagePicker.append(folioLabel,folioGo,folioCancel);pagePicker.hidden=true;
const controls=E('div',undefined,'ew-zoom-controls'),minus=E('button','−','secondary'),zoomLabel=E('output','100 %'),plus=E('button','+','secondary'),fit=E('button','100 %','secondary');
minus.setAttribute('aria-label','Réduire le zoom');plus.setAttribute('aria-label','Agrandir le zoom');
const viewport=E('div',undefined,'ew-editor-viewport'),stage=E('div',undefined,'ew-editor-workspace'),pdfCanvas=E('canvas',undefined,'ew-pdf-layer'),detailCanvas=E('canvas',undefined,'ew-pdf-detail'),ink=E('canvas',undefined,'ew-ink-layer');
const dock=E('div',undefined,'ew-editor-dock'),tools=E('div',undefined,'ew-editor-toolbar'),options=E('div',undefined,'ew-editor-options'),info=E('div','Mode navigation : glisser pour déplacer · pincer pour zoomer','ew-editor-status'),library=E('section',undefined,'ew-symbol-library');library.hidden=true;
const color=E('input'),stroke=E('input'),fontSize=E('input'),fontDisplay=E('output','16 px'),visibility=E('select'),save=E('button','Enregistrer','ew-save'),buttons={};
color.type='color';color.value='#444444';stroke.type='range';stroke.min=1;stroke.max=10;stroke.value=3;fontSize.type='range';fontSize.min=String(MIN_TEXT_SIZE);fontSize.max=String(MAX_TEXT_SIZE);fontSize.step='1';fontSize.value='16';
[['shared','Partagée'],['personal','Personnelle']].forEach(([v,t])=>{const o=E('option',t);o.value=v;visibility.append(o)});
visibility.value=initialVisibility==='personal'?'personal':'shared';
const label=(s,control)=>{const e=E('label',s);e.append(control);return e};
const fontLabel=E('label','Texte ');fontLabel.className='ew-font-control';fontLabel.append(fontSize,fontDisplay);
options.append(label('Couleur ',color),label('Épaisseur ',stroke),fontLabel,label('Visibilité ',visibility),save);
const actions=E('div',undefined,'ew-symbol-actions'),editTextBtn=E('button','Modifier texte','secondary'),groupBtn=E('button','Grouper','secondary'),splitBtn=E('button','Dissocier','secondary'),rotateBtn=E('button','↻ 90°','secondary'),growBtn=E('button','+ Taille','secondary'),shrinkBtn=E('button','− Taille','secondary'),deleteBtn=E('button','Supprimer','secondary');
const copyBtn=E('button','Copier','secondary');
copyBtn.type='button';copyBtn.setAttribute('aria-keyshortcuts','Control+C Meta+C');
const shortenLeader=E('button','− Trait','secondary'),extendLeader=E('button','+ Trait','secondary');
shortenLeader.type=extendLeader.type='button';
shortenLeader.title='Raccourcir le trait de la bulle';extendLeader.title='Allonger le trait de la bulle';
actions.append(copyBtn,editTextBtn,groupBtn,splitBtn,rotateBtn,shrinkBtn,growBtn,deleteBtn);actions.hidden=true;dock.append(actions);
navigator.append(prev,pageLabel,next);controls.append(minus,zoomLabel,plus,fit);
if(downloadOriginal){
 const download=E('button','↓','secondary');
 download.type='button';
 download.setAttribute('aria-label','Télécharger le PDF original');
 download.title='Télécharger le PDF original';
 download.onclick=async()=>{
  if(!pdf||download.disabled)return;
  download.disabled=true;
  try{
   const bytes=await pdf.getData();
   const url=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'}));
   const link=E('a');link.href=url;link.download=String(doc.filename||'schema.pdf').replace(/[\\/:*?"<>|]/g,'_');
   document.body.append(link);link.click();link.remove();
   setTimeout(()=>URL.revokeObjectURL(url),2000);
  }catch(err){if(backdrop.isConnected)setStatus('Téléchargement impossible : '+err.message,true)}
  finally{download.disabled=false}
 };
 controls.append(download);
}
const selectTextToggle=E('button','Sélectionner du texte','ew-select-pdf-text');
selectTextToggle.type='button';selectTextToggle.setAttribute('aria-pressed','false');
const selectionTools=E('div',undefined,'ew-pdf-selection-tools');
const copyPlainBtn=E('button','Copier le texte'),placePlainBtn=E('button','Coller sur le folio','secondary');
selectionTools.hidden=true;selectionTools.append(copyPlainBtn);
if(!readOnly)selectionTools.append(placePlainBtn);
for(const button of [copyPlainBtn,placePlainBtn]){
 button.type='button';button.disabled=true;
 button.addEventListener('pointerdown',event=>event.preventDefault());
}
const selectable=E('div',undefined,'ew-pdf-selectable'),pdfText=E('div',undefined,'ew-pdf-text-layer'),addedText=E('div',undefined,'ew-added-text-layer');
selectable.hidden=true;selectable.append(pdfText,addedText);viewport.append(selectable);
const titleRow=E('div',undefined,'ew-folio-heading');
titleRow.append(backLink,heading);
top.append(titleRow,navigator,controls,findToggle,selectTextToggle,close);stage.append(pdfCanvas);viewport.append(stage,detailCanvas,ink,findLayer);detailCanvas.hidden=true;
panel.append(top,pagePicker,findForm,selectionTools);
let pdf,activeExtra=null,showOriginal=false;
const compare=E('div',undefined,'ew-editor-compare');compare.hidden=true;
if(readOnly){
 const originalBtn=E('button','Original','secondary'),correctedBtn=E('button','Avec corrections','secondary');
 compare.setAttribute('role','group');compare.setAttribute('aria-label','Affichage du schéma');
 for(const button of [originalBtn,correctedBtn])button.type='button';
 const display=showCorrections=>{
  originalBtn.setAttribute('aria-pressed',String(!showCorrections));
  correctedBtn.setAttribute('aria-pressed',String(showCorrections));
  ink.classList.toggle('ew-ink-original',!showCorrections);
  showOriginal=!showCorrections;
  if(!selectable.hidden)closeTextSelection();
  if(pdf){
   if(showOriginal)historyStack=historyStack.filter(entry=>!entry.extra);
   backLink.disabled=!historyStack.length;
   if(showOriginal&&activeExtra)goToPage(page);else displayPageLabel(currentFolio);
  }
 };
 originalBtn.onclick=()=>display(false);correctedBtn.onclick=()=>display(true);
 compare.append(originalBtn,correctedBtn);panel.append(compare);display(!startAtOriginal);
}
const progress=E('progress',undefined,'ew-editor-progress');progress.max=100;progress.hidden=true;progress.setAttribute('aria-label','Chargement du schéma');
const textForm=E('form',undefined,'ew-editor-text-form');textForm.hidden=true;
const textInput=E('input'),textLabel=E('label','Texte sur le schéma'),textOk=E('button','Valider le texte'),textCancel=E('button','Annuler le texte','secondary');
textInput.required=true;textInput.maxLength=250;textLabel.append(textInput);textCancel.type='button';
textForm.append(textLabel,textOk,textCancel);
info.setAttribute('role','status');
const photoTools=E('div',undefined,'ew-editor-text-form'),photoInput=E('input'),takePhoto=E('button','Prendre une photo'),pickPhoto=E('button','Choisir une photo','secondary'),closePhoto=E('button','Annuler','secondary');
photoTools.hidden=true;photoTools.setAttribute('role','group');photoTools.setAttribute('aria-label','Ajouter une photo');
photoInput.type='file';photoInput.accept='image/*';photoInput.hidden=true;photoInput.setAttribute('aria-label','Fichier photo');
for(const button of [takePhoto,pickPhoto,closePhoto])button.type='button';
photoTools.append(takePhoto,pickPhoto,closePhoto);
const folioForm=E('form',undefined,'ew-editor-text-form');folioForm.hidden=true;
const folioWhere=E('select'),folioAfter=E('input'),folioAdd=E('button','Insérer le folio'),folioAbort=E('button','Annuler','secondary');
folioAbort.type='button';
for(const [value,name] of [['after','Après ce folio'],['before','Avant ce folio'],['start','Au début du plan'],['end','À la fin du plan'],['number','Après une autre page PDF']]){
 const option=E('option',name);option.value=value;folioWhere.append(option);
}
folioAfter.type='number';folioAfter.min='1';folioAfter.step='1';
const folioAfterLabel=label('Numéro de page PDF',folioAfter);
folioWhere.onchange=()=>{
 const explicit=folioWhere.value==='number';
 folioAfterLabel.hidden=!explicit;folioAfter.disabled=!explicit;folioAfter.required=explicit;
 if(explicit)folioAfter.focus();
};
folioForm.append(label('Position du nouveau folio',folioWhere),folioAfterLabel,folioAdd,folioAbort);
panel.append(progress,viewport);if(!readOnly)panel.append(textForm,folioForm,photoTools,photoInput,library,dock);panel.append(info);dock.append(tools,options);backdrop.append(panel);document.body.append(backdrop);document.body.classList.add('ew-editing');
let otherObjects=[];
let loadingTask,page=1,activeCrop=null,mode='navigate',items=[],rows=[],own=null,draft=null,dirty=false,busy=false,baseW=1,baseH=1,zoom=1,tx=0,ty=0,pan=null,gesture=null,inkScale=1,pdfPage=null,qualityTimer=null,selectedId=null,drag=null,symbolCatalog=[...BUILTIN_SYMBOLS];
const pointers=new Map();
let groupingIds=null,photoRequest=0,pendingPhoto=null,clipboard=null;
const photoCache=new Map();
const undoStack=[],redoStack=[];
let currentState='[]',savedState='[]',textTarget=null,loading=false,saving=false;
function refreshHistory(){
 if(readOnly)return;
 buttons.undo.disabled=busy||!undoStack.length;
 buttons.redo.disabled=busy||!redoStack.length;
 buttons.paste.disabled=busy||!clipboard;
 options.classList.toggle('is-hidden',mode==='navigate'&&!dirty);
}
function commitChange(message){
 const state=JSON.stringify(items);
 if(state!==currentState){
  undoStack.push(currentState);
  if(undoStack.length>40)undoStack.shift();
  redoStack.length=0;
  currentState=state;
 }
 dirty=currentState!==savedState;refreshHistory();paint();refreshSelection();setStatus(message);
}
function stepHistory(from,to,message){
 if(busy||pointers.size||!from.length)return;
 to.push(currentState);currentState=from.pop();items=JSON.parse(currentState);
 dirty=currentState!==savedState;selectedId=null;groupingIds=null;
 refreshHistory();paint();refreshSelection();setStatus(message);
}
function cancelText(){textForm.hidden=true;textTarget=null}
function editText(target,item,kind=item?.k||'text'){
 textTarget={point:target,item,kind};textInput.value=item?.text||'';
 textLabel.firstChild.textContent=kind==='bubble'?'Commentaire de la bulle':'Texte sur le schéma';
 textOk.textContent=kind==='bubble'?'Valider la bulle':'Valider le texte';
 textForm.hidden=false;textInput.focus();
}
textCancel.onclick=()=>{cancelText();selectMode('navigate')};
textInput.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();textCancel.onclick()}});
textForm.onsubmit=e=>{
 e.preventDefault();
 const value=textInput.value.trim();if(!value||!textTarget)return;
 const {point,item,kind}=textTarget;
 const object=item||{k:kind,id:crypto.randomUUID(),x:point?.x,y:point?.y,color:color.value,fontSize:Number(fontSize.value)/Math.max(1,baseW)};
 object.text=value;if(!item)items.push(object);
 cancelText();selectMode('select');selectedId=object.id;commitChange((kind==='bubble'?'Bulle mise à jour':'Texte mis à jour')+' · Enregistrer pour conserver.');
};
const setStatus=(s,error=false)=>{info.textContent=s;info.style.color=error?'#a52b2b':''};
let regularColor=color.value,highlightColor='#efc400';
function selectMode(m){
 if(!selectable.hidden)closeTextSelection();
 if(mode==='highlight'&&m!=='highlight'){highlightColor=color.value;color.value=regularColor}
 if(mode!=='highlight'&&m==='highlight'){regularColor=color.value;color.value=highlightColor}
 cancelText();photoRequest++;pendingPhoto=null;photoTools.hidden=true;groupingIds=null;mode=m;if(m!=='select')selectedId=null;refreshSelection();Object.entries(buttons).forEach(([k,b])=>b.classList.toggle('is-active',k===m));refreshHistory();ink.style.cursor=m==='navigate'?'grab':m==='text'?'text':'crosshair';setStatus(m==='paste'?'Touche le folio à l’endroit où tu veux coller.':m==='bubble'?'Touche le schéma à l’endroit où tu veux poser la bulle.':m==='navigate'?(correctionAuthor?'Envoyé par '+correctionAuthor:'Navigation : un doigt pour déplacer, deux pour zoomer. Touchez un renvoi PDF pour changer de folio.'):'Outil actif : '+buttons[m]?.textContent+'. Deux doigts pour naviguer.')}
const photoButton=E('button','Photo');photoButton.type='button';buttons.photo=photoButton;
photoButton.onclick=()=>{
 if(busy||readOnly)return;
 if(!folioForm.hidden)cancelFolio();
 if(!photoTools.hidden||mode==='photo'){selectMode('navigate');return}
 library.hidden=true;selectMode('navigate');photoTools.hidden=false;takePhoto.focus();
};
takePhoto.onclick=()=>{photoInput.setAttribute('capture','environment');photoInput.click()};
pickPhoto.onclick=()=>{photoInput.removeAttribute('capture');photoInput.click()};
closePhoto.onclick=()=>selectMode('navigate');
photoInput.onchange=async()=>{
 const file=photoInput.files?.[0];photoInput.value='';
 if(!file)return;
 const request=++photoRequest,origin=page;
 photoTools.hidden=true;setStatus('Préparation de la photo…');
 try{
  const photo=await preparePhoto(file);
  if(request!==photoRequest||page!==origin||busy||!backdrop.isConnected)return;
  selectMode('photo');pendingPhoto=photo;setStatus('Touche le folio pour placer la photo.');
 }catch(err){
  if(request===photoRequest&&backdrop.isConnected)setStatus(err.message,true);
 }
};
const addFolioButton=E('button','+ Folio vierge'),deleteFolioButton=E('button','Supprimer ce folio','secondary');
addFolioButton.type=deleteFolioButton.type='button';
addFolioButton.onclick=()=>{
 if(busy||activeExtra||!textForm.hidden||!folioForm.hidden)return;
 library.hidden=true;selectMode('navigate');folioForm.hidden=false;
 folioWhere.value='after';folioAfter.value=String(page);folioAfter.max=String(pdf.numPages);folioWhere.onchange();
 folioWhere.focus();
};
function cancelFolio(){
 folioForm.hidden=true;selectMode('navigate');paint();
}
folioAbort.onclick=cancelFolio;
const choices=[['✋ Déplacer','navigate'],['☝ Sélection','select'],['Coller','paste'],['▦ Symboles','symbols'],['✎ Crayon','pen'],['Surligneur','highlight'],['／ Trait','line'],['▭ Correcteur','white'],['T Texte','text'],['+ Annotation','bubble'],['⌫ Gomme','erase'],['↶ Annuler','undo'],['↷ Rétablir','redo']];
for(const [name,k]of choices){const b=E('button',name);b.type='button';buttons[k]=b;tools.append(b);b.onclick=()=>{if(busy)return;if(!folioForm.hidden)cancelFolio();if(k==='undo')return stepHistory(undoStack,redoStack,'Modification annulée.');if(k==='redo')return stepHistory(redoStack,undoStack,'Modification rétablie.');if(k==='paste'){armPaste();return}if(k==='symbols'){selectMode('select');library.hidden=false;library.classList.remove('ew-symbol-detail-open');libForm.replaceChildren();libSearch.hidden=false;libList.hidden=false;library.scrollTop=0;renderCatalog();setStatus('Choisissez un symbole en touchant son dessin.');return}library.hidden=true;selectMode(k)}}
tools.insertBefore(photoButton,buttons.bubble);
buttons.paste.disabled=true;buttons.paste.setAttribute('aria-keyshortcuts','Control+V Meta+V');
if(showFolioTools)tools.append(addFolioButton);
const byId=id=>items.find(o=>o.id===id);
const selected=()=>byId(selectedId);
function members(o=selected()){
 if(!o)return [];
 return o.grouped&&o.groupId?items.filter(q=>q.groupId===o.groupId&&q.grouped):[o];
}
function refreshSelection(){
 const o=selected(),selecting=Boolean(groupingIds),bubble=o?.k==='bubble',editable=o&&['symbol','text','photo','bubble'].includes(o.k);
 if(bubble&&!shortenLeader.isConnected)groupBtn.before(shrinkBtn,growBtn,shortenLeader,extendLeader);
 if(!bubble&&shortenLeader.isConnected){
  shortenLeader.remove();extendLeader.remove();deleteBtn.before(shrinkBtn,growBtn);
 }
 shrinkBtn.textContent=bubble?'− Bulle':'− Taille';growBtn.textContent=bubble?'+ Bulle':'+ Taille';
 shortenLeader.disabled=extendLeader.disabled=selecting||!bubble;
 actions.hidden=mode!=='select'||!o;
 copyBtn.disabled=selecting||!o;
 editTextBtn.disabled=selecting||!o||!['text','bubble'].includes(o.k);
 editTextBtn.textContent=o?.k==='bubble'?'Modifier la bulle':'Modifier texte';
 const maxFont=bubble?Math.max(MAX_TEXT_SIZE,Math.ceil(bubbleBaseSize(baseW)*1.7)):MAX_TEXT_SIZE;
 fontLabel.firstChild.textContent=bubble?'Texte de la bulle ':'Texte ';
 fontSize.max=String(maxFont);
 if(bubble||o?.k==='text'){
  const size=bubble?bubbleTextSize(o,baseW):textSize(o,baseW);
  fontSize.value=String(clamp(Math.round(size),MIN_TEXT_SIZE,maxFont));
  fontDisplay.textContent=fontSize.value+' px';
  if(!bubble&&/^#[a-f\d]{6}$/i.test(o.color||''))color.value=o.color;
 }
 groupBtn.textContent=selecting?'Grouper ('+groupingIds.size+')':'Grouper';
 groupBtn.disabled=!o||(!selecting&&members(o).length>1);
 splitBtn.textContent=selecting?'Annuler':'Dissocier';
 splitBtn.disabled=!selecting&&members(o).length<2;
 growBtn.disabled=shrinkBtn.disabled=selecting||!editable;
 rotateBtn.disabled=selecting||!o||!['symbol','text','photo'].includes(o.k);
 deleteBtn.disabled=selecting;
}
function mutate(msg){commitChange(msg+' · Enregistrer pour conserver.')}
function copySelection(){
 const anchor=selected();
 if(readOnly||busy||pointers.size||mode!=='select'||!anchor||groupingIds)return false;
 clipboard={objects:structuredClone(members(anchor)),anchor:{x:anchor.x,y:anchor.y}};
 refreshHistory();setStatus('Sélection copiée. Touche « Coller », puis le folio.');
 return true;
}
copyBtn.onclick=copySelection;
function armPaste(){
 if(readOnly||busy||pointers.size||!clipboard||!textForm.hidden||!folioForm.hidden)return false;
 library.hidden=true;
 selectMode(mode==='paste'?'select':'paste');
 return true;
}
function pasteSelection(point){
 if(!clipboard)return;
 const {anchor,objects,plainText}=clipboard;
 let left=1,top=1,right=0,bottom=0;
 const include=(x,y)=>{
  left=Math.min(left,x);top=Math.min(top,y);right=Math.max(right,x);bottom=Math.max(bottom,y);
 };
 for(const object of objects){
  const {k,x,y,x2=x,y2=y,pts,w,h,rotation}=object;
  include(x,y);include(x2,y2);
  for(const [px,py] of pts||[])include(px,py);
  if(plainText){
   const ctx=ink.getContext('2d'),size=textSize(object,baseW);
   setTextFont(ctx,size);
   include(x+Math.min(.95,ctx.measureText(object.text).width/baseW),y+size/2/baseH);
   include(x,y-size/2/baseH);
  }
  if(k==='photo'||k==='symbol'){
   const width=w||(k==='symbol'?.07:0),height=h||(k==='symbol'?.09:0);
   const angle=k==='symbol'?(rotation||0)*Math.PI/180:0;
   const c=Math.abs(Math.cos(angle)),s=Math.abs(Math.sin(angle));
   const halfW=(width*c+height*baseH/baseW*s)/2,halfH=(height*c+width*baseW/baseH*s)/2;
   include(x-halfW,y-halfH);include(x+halfW,y+halfH);
  }
 }
 const dx=clamp(point.x-anchor.x,-left,1-right),dy=clamp(point.y-anchor.y,-top,1-bottom);
 const copies=structuredClone(objects),groups=new Map();
 for(const object of copies){
  object.id=crypto.randomUUID();
  if(object.grouped&&object.groupId){
   if(!groups.has(object.groupId))groups.set(object.groupId,crypto.randomUUID());
   object.groupId=groups.get(object.groupId);
  }else{
   delete object.groupId;delete object.grouped;
  }
  translateObject(object,dx,dy);
 }
 items.push(...copies);
 selectMode('select');selectedId=copies[0].id;
 mutate(copies.length===1?'Élément collé':'Groupe collé');
}
function selectedText(){
 const object=selected();
 return mode==='select'&&object?.k==='text'?object:null;
}
color.onchange=()=>{
 const object=selectedText();
 if(object){object.color=color.value;mutate('Couleur du texte modifiée')}
};
function fontSizeTarget(){
 const o=selected();
 return mode==='select'&&(o?.k==='text'||o?.k==='bubble')?o:null;
}
fontSize.oninput=()=>{
 const px=Number(fontSize.value),o=fontSizeTarget();
 fontDisplay.textContent=px+' px';
 if(!o)return;
 o[o.k==='bubble'?'bubbleFontSize':'fontSize']=px/Math.max(1,baseW);
 paint();
};
fontSize.onchange=()=>{if(fontSizeTarget())mutate('Taille du texte modifiée')};
editTextBtn.onclick=()=>{const o=selected();if(o&&!editTextBtn.disabled)editText(null,o)};
groupBtn.onclick=()=>{
 const o=selected();if(!o||busy)return;
 if(groupingIds){
  if(groupingIds.size<2){setStatus('Touche un autre élément du schéma pour le grouper.');return}
  const groupId=crypto.randomUUID();
  for(const item of items)if(groupingIds.has(item.id)){item.groupId=groupId;item.grouped=true}
  groupingIds=null;
  mutate('Éléments groupés');return;
 }
 if(o.groupId&&!o.grouped){
  const former=items.filter(item=>item.groupId===o.groupId);
  if(former.length>1){former.forEach(item=>{item.grouped=true});mutate('Éléments regroupés');return}
 }
 groupingIds=new Set([o.id]);
 refreshSelection();paint();
 setStatus('Touche les autres éléments, puis appuie de nouveau sur Grouper.');
};
splitBtn.onclick=()=>{
 if(groupingIds){groupingIds=null;refreshSelection();paint();setStatus('Sélection du groupe annulée.');return}
 const group=members();
 if(group.length<2)return;
 group.forEach(o=>{o.grouped=false});mutate('Éléments dissociés');
};
rotateBtn.onclick=()=>{
 const o=selected();if(rotateBtn.disabled||busy||!o)return;
 if(o.k==='photo'){
  // Photo dimensions describe the visible bounds after rotation.
  const width=o.h*baseH/baseW,height=o.w*baseW/baseH;
  const fit=Math.min(1,1/width,1/height);
  o.w=width*fit;o.h=height*fit;
  o.x=clamp(o.x,o.w/2,1-o.w/2);o.y=clamp(o.y,o.h/2,1-o.h/2);
 }
 o.rotation=((o.rotation||0)+90)%360;mutate('Rotation effectuée');
};
function scaleSelected(factor){
 const o=selected();
 if(o?.k==='text'){
  const size=Math.round(textSize(o,baseW)),step=factor>1?2:-2;
  o.fontSize=clamp(size+step,MIN_TEXT_SIZE,MAX_TEXT_SIZE)/Math.max(1,baseW);
  mutate('Taille du texte modifiée');
 }else if(o?.k==='bubble'){
  const step=factor>1?.15:-.15;
  o.bubbleScale=clamp(Math.round(((o.bubbleScale||1)+step)*100)/100,.65,1.7);
  mutate('Taille de la bulle modifiée');
 }else if(o?.k==='photo'){
  const bound=clamp(factor,.06/Math.max(o.w,o.h),.94/Math.max(o.w,o.h));
  o.w*=bound;o.h*=bound;
  o.x=clamp(o.x,o.w/2,1-o.w/2);o.y=clamp(o.y,o.h/2,1-o.h/2);
  mutate('Taille de la photo modifiée');
 }else if(o?.k==='symbol'){
  o.w=clamp((o.w||.07)*factor,.02,.4);o.h=clamp((o.h||.09)*factor,.02,.4);mutate('Taille modifiée');
 }
}
growBtn.onclick=()=>scaleSelected(1.2);shrinkBtn.onclick=()=>scaleSelected(.83);
function resizeLeader(step){
 const o=selected();if(o?.k!=='bubble'||busy)return;
 const length=o.leaderLength??bubbleBaseSize(baseW)*.85/baseW;
 o.leaderLength=clamp(Math.round((length+step)*10000)/10000,0,.24);
 mutate('Longueur du trait modifiée');
}
shortenLeader.onclick=()=>resizeLeader(-.025);
extendLeader.onclick=()=>resizeLeader(.025);
deleteBtn.onclick=()=>{const ids=new Set(members().map(q=>q.id));items=items.filter(q=>!ids.has(q.id));selectedId=null;mutate('Sélection supprimée')};
const libHead=E('div',undefined,'ew-symbol-head'),libTitle=E('strong','Bibliothèque de symboles'),libClose=E('button','✕','secondary'),libSearch=E('input'),libList=E('div',undefined,'ew-symbol-list'),libForm=E('div',undefined,'ew-symbol-form');
const backToGallery=E('button','‹ Autres symboles','secondary');backToGallery.type='button';backToGallery.className='ew-symbol-back';backToGallery.onclick=()=>{libForm.replaceChildren();library.classList.remove('ew-symbol-detail-open');libSearch.hidden=false;libList.hidden=false;library.scrollTop=0};
libSearch.type='search';libSearch.placeholder='Rechercher…';libHead.append(libTitle,backToGallery,libClose);library.append(libHead,libSearch,libList,libForm);libClose.onclick=()=>{library.hidden=true;libForm.replaceChildren()};
libSearch.oninput=()=>renderCatalog();
let catalogManaged=false;
if(manageSymbols&&!readOnly){const manage=E('button','Gérer / Dessiner','secondary');manage.type='button';libHead.insertBefore(manage,libClose);manage.onclick=async()=>{manage.disabled=true;try{const updated=await manageSymbols();if(updated){catalogManaged=true;symbolCatalog=mergeCatalog(updated);renderCatalog()}}catch(error){setStatus(error.message,true)}finally{manage.disabled=false}}}
function renderCatalog(){
libList.replaceChildren();
const query=libSearch.value.trim().toLocaleLowerCase('fr');
const matches=symbolCatalog.filter(s=>s.active!==false&&[s.name,s.category,s.slug].join(' ').toLocaleLowerCase('fr').includes(query));
const categories=[...new Set(matches.map(s=>s.category))];
for(const category of categories){
const title=E('h3',category,'ew-symbol-category');libList.append(title);
const grid=E('div',undefined,'ew-symbol-grid');
for(const s of matches.filter(s=>s.category===category)){
const b=E('button',undefined,'ew-symbol-choice'),canvasBox=E('div',undefined,'ew-symbol-preview'),canvas=E('canvas'),caption=E('span',s.name,'ew-symbol-caption');
b.type='button';b.setAttribute('aria-label','Insérer '+s.name);
const dpr=Math.max(1,Math.min(3,window.devicePixelRatio||1));canvas.width=Math.round(92*dpr);canvas.height=Math.round(92*dpr);canvas.style.width='92px';canvas.style.height='92px';
const ctx=canvas.getContext('2d');if(ctx){ctx.scale(dpr,dpr);renderSym(ctx,{x:.5,y:.5,w:.7,h:.7,paths:s.paths,color:'#26333e'},92,92)}
canvasBox.append(canvas);b.append(canvasBox,caption);b.onclick=()=>showSymbolForm(s);grid.append(b);
}
libList.append(grid)
}
if(!matches.length)libList.append(E('p','Aucun symbole correspondant. Essayez une autre recherche.','ew-symbol-empty'));
}
function showSymbolForm(s){libForm.replaceChildren();library.classList.add('ew-symbol-detail-open');libSearch.hidden=true;libList.hidden=true;library.scrollTop=0;
const selectedHeader=E('div',undefined,'ew-symbol-selected');
const selectedPreview=E('canvas');const dpr=Math.min(3,Math.max(1,devicePixelRatio||1));selectedPreview.width=90*dpr;selectedPreview.height=90*dpr;selectedPreview.style.width='90px';selectedPreview.style.height='90px';
const context=selectedPreview.getContext('2d');if(context){context.scale(dpr,dpr);renderSym(context,{x:.5,y:.5,w:.70,h:.70,paths:s.paths},90,90)}
selectedHeader.append(selectedPreview,E('strong',s.name));
libForm.append(selectedHeader);
const form=E('form'),fields={};
for(const [key,caption,example] of [['repere','Repère','10Q1'],['reference','Référence','A9P22602'],['fonction','Caractéristiques','C2A']]){const label=E('label',caption),input=E('input');input.type='text';input.maxLength=90;input.placeholder=example;fields[key]=input;label.append(input);form.append(label)}
const sizeLabel=E('label','Taille des textes (px)'),symbolTextSize=E('input');symbolTextSize.type='number';symbolTextSize.min=String(MIN_TEXT_SIZE);symbolTextSize.max=String(MAX_TEXT_SIZE);symbolTextSize.step='1';symbolTextSize.value=fontSize.value;sizeLabel.append(symbolTextSize);form.append(sizeLabel);
const submit=E('button','Insérer sur le PDF');submit.type='submit';form.append(submit);libForm.append(form);library.scrollTop=0;
form.onsubmit=e=>{e.preventDefault();const groupId=crypto.randomUUID(),x=.35,y=.35,w=.072,h=.095;
const group=[{k:'symbol',id:crypto.randomUUID(),groupId,grouped:true,symbolId:s.id,name:s.name,paths:s.paths,x,y,w,h,rotation:0,color:color.value}];
let j=0;for(const key of ['repere','reference','fonction']){const val=fields[key].value.trim();if(val){group.push({k:'text',id:crypto.randomUUID(),groupId,grouped:true,field:key,x:x+w/2+.018,y:y-.025+j*.029,text:val,color:color.value,fontSize:clamp(Number(symbolTextSize.value)||16,MIN_TEXT_SIZE,MAX_TEXT_SIZE)/Math.max(1,baseW)});j++}}
items.push(...group);library.hidden=true;libForm.replaceChildren();selectMode('select');selectedId=group[0].id;mutate(s.name+' inséré : déplacez-le avec le doigt')}
}

selectMode('navigate');
const activeRows=()=>rows.filter(isActiveAnnotation);
const pageRows=()=>rows.filter(r=>r.page===page&&isActiveAnnotation(r)&&decode(r.content));
const permittedExtras=()=>showOriginal?[]:extraFolios(activeRows(),pdf.numPages);
function deletableFolio(){
 if(readOnly||!showFolioTools||!activeExtra||!user.id)return null;
 return permittedExtras().find(folio=>folio.id===activeExtra&&folio.author===user.id)||null;
}
const currentSequence=()=>folioSequence(pdf.numPages,permittedExtras());
const drawingFor=row=>folioInk(decode(row.content)||[],activeExtra);
// The editable objects live in items. Rebuild the read-only layer in load()
// whenever the folio, visibility or saved rows change, never during a gesture.
function otherDrawings(){return otherObjects}
function drawSelection(ctx,o){
 const x=o.x*baseW,y=o.y*baseH;
 ctx.save();ctx.strokeStyle='#557992';ctx.setLineDash([5,4]);
 if(o.k==='text'){
  const size=textSize(o,baseW);setTextFont(ctx,size);
  ctx.translate(x,y);ctx.rotate(textAngle(o));
  ctx.strokeRect(-4,-size/2-3,ctx.measureText(o.text||'').width+8,size+6);
 }else if(o.k==='bubble'){
  const box=bubbleBox(ctx,o,baseW,baseH);
  ctx.strokeRect(box.x-2,box.y-2,box.width+4,box.height+4);
 }else if(o.k==='photo'){
  ctx.strokeRect(x-o.w*baseW/2-3,y-o.h*baseH/2-3,o.w*baseW+6,o.h*baseH+6);
 }else if(o.k==='symbol'){
  const width=(o.w||.07)*baseW,height=(o.h||.09)*baseH;
  ctx.translate(x,y);ctx.rotate((o.rotation||0)*Math.PI/180);
  ctx.strokeRect(-width/2-5,-height/2-5,width+10,height+10);
 }else ctx.strokeRect(x-9,y-21,Math.max(30,String(o.text||'').length*9),25);
 ctx.restore();
}
function paint(){
 const ctx=ink.getContext('2d');
 ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,ink.width,ink.height);
 ctx.setTransform(inkScale*zoom,0,0,inkScale*zoom,tx*inkScale,ty*inkScale);
 const others=otherDrawings();
 const sources=new Set([...others,...items].filter(o=>o.k==='photo').map(o=>o.source));
 for(const source of photoCache.keys())if(!sources.has(source))photoCache.delete(source);
 for(const source of sources)if(!photoCache.has(source)){
  const asset=photoAsset(photoCache,source);
  asset?.ready.then(()=>{if(backdrop.isConnected&&photoCache.get(source)===asset)paint()})
   .catch(err=>{if(backdrop.isConnected&&photoCache.get(source)===asset)setStatus(err.message,true)});
 }
 draw(ctx,others,baseW,baseH,photoCache);draw(ctx,items,baseW,baseH,photoCache);
 if(mode==='select'){
  const highlighted=groupingIds?items.filter(o=>groupingIds.has(o.id)):members();
  highlighted.forEach(o=>drawSelection(ctx,o));
 }
 if(draft)draw(ctx,[draft],baseW,baseH);
 drawFindMatch();
}
function load(preserveHistory=false){
 const visible=pageRows(),editable=r=>r.author_id===user.id&&r.visibility===visibility.value;
 const drawingRows=visible.filter(editable);
 otherObjects=visible.filter(r=>!editable(r)).flatMap(drawingFor);
 own=drawingRows[0]||null;
 items=drawingRows.flatMap(r=>drawingFor(r).map((object,index)=>({...object,id:object.id||r.id+'-'+index})));
 if(!preserveHistory||JSON.stringify(items)!==currentState){undoStack.length=0;redoStack.length=0}
 currentState=savedState=JSON.stringify(items);dirty=false;selectedId=null;groupingIds=null;
 if(readOnly)compare.hidden=!activeRows().some(r=>decode(r.content)?.length);
 refreshHistory();paint();refreshSelection();
}
const folioPages=new Map(),ambiguousFolios=new Set();let folioIndexTask=null,pickerModeChosen=false,currentFolio=null;
function folioKey(value){return String(value??'').trim().replace(',','.').replace(/^0+(?=\d)/,'').toLowerCase()}
function textBox(item,view){
 const [a,b,c,d,x,y]=item.transform,w=item.width||0,h=item.height||Math.hypot(c,d),along=Math.hypot(a,b)||1,up=Math.hypot(c,d)||1;
 const dx=a/along*w,dy=b/along*w,hx=c/up*h,hy=d/up*h;
 const points=[[x,y],[x+dx,y+dy],[x+dx+hx,y+dy+hy],[x+hx,y+hy]].map(point=>view.convertToViewportPoint(...point));
 return [Math.min(...points.map(p=>p[0])),Math.min(...points.map(p=>p[1])),Math.max(...points.map(p=>p[0])),Math.max(...points.map(p=>p[1]))];
}
function folioMetadata(content,p){
 const view=p.getViewport({scale:1}),items=content.items.filter(item=>typeof item.str==='string'&&Array.isArray(item.transform)).map(item=>({text:item.str.trim(),box:textBox(item,view)}));
 const anchor=items.find(item=>/^folio(?:\s*(?:n[°o.]*)?)?$/i.test(item.text));if(!anchor)return{folio:null,items};
 const [x0,y0,x1,y1]=anchor.box,cx=(x0+x1)/2,cy=(y0+y1)/2,height=Math.max(3,y1-y0);
 const candidates=items.filter(item=>/^\d{1,4}(?:[.,]\d{1,3})?$/.test(item.text)).map(item=>({item,dx:Math.abs((item.box[0]+item.box[2])/2-cx),dy:(item.box[1]+item.box[3])/2-cy})).filter(value=>value.dy>0&&value.dy<Math.max(28,height*4)&&value.dx<Math.max(25,(x1-x0)*2)).sort((a,b)=>(a.dy*2+a.dx)-(b.dy*2+b.dx));
 return {folio:candidates[0]?.item.text||null,items};
}
function normalizeFind(text){
 return String(text??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('fr').replace(/\s+/g,' ').trim();
}
function findOnPage(metadata,query,number,width){
 let text='';
 const spans=[];
 for(const item of metadata.items){
  const value=normalizeFind(item.text);
  if(!value)continue;
  if(text)text+=' ';
  const start=text.length;
  text+=value;
  spans.push({start,end:text.length,box:item.box});
 }
 const matches=[];
 let first=0;
 for(let i=text.indexOf(query);i>=0;i=text.indexOf(query,i+query.length)){
  while(first<spans.length&&spans[first].end<=i)first++;
  const boxes=[];
  for(let n=first;n<spans.length&&spans[n].start<i+query.length;n++)boxes.push(spans[n].box);
  if(boxes.length)matches.push({page:number,folio:metadata.folio,width,boxes});
 }
 return {matches,hasText:!!text};
}
function drawFindMatch(){
 findLayer.hidden=Boolean(activeExtra)||!activeFind||activeFind.page!==page;
 if(findLayer.hidden)return;
 if(paintedFind!==activeFind){
  paintedFind=activeFind;
  findLayer.replaceChildren(...activeFind.boxes.map(([x0,y0,x1,y1])=>{
   const mark=E('span');
   Object.assign(mark.style,{left:x0+'px',top:y0+'px',width:Math.max(2,x1-x0)+'px',height:Math.max(2,y1-y0)+'px'});
   return mark;
  }));
 }
 findLayer.style.transform='translate('+tx+'px,'+ty+'px) scale('+(baseW/activeFind.width*zoom)+')';
}
function clearFind(){
 findRun++;
 findResults=[];findIndex=-1;activeFind=null;
 findPrev.disabled=findNext.disabled=true;
 findStatus.textContent='';
 paint();
}
function setFindOpen(open){
 if(open&&!selectable.hidden)closeTextSelection();
 findForm.hidden=!open;
 findToggle.setAttribute('aria-expanded',String(open));
 if(open){pagePicker.hidden=true;findInput.focus()}
 else{clearFind();findToggle.focus()}
}
async function showMatch(index){
 if(!findResults.length||jumpingToMatch)return;
 if(!textForm.hidden){
  findStatus.textContent='Valide ou annule le texte en cours avant de changer de folio.';return;
 }
 const run=findRun,result=findResults[index];
 jumpingToMatch=true;
 try{
  if(!await goToPage(result.page)||run!==findRun||!backdrop.isConnected)return;
  findIndex=index;activeFind=result;
  const [x0,y0,x1,y1]=result.boxes[0],scale=baseW/result.width,x=(x0+x1)*scale/2,y=(y0+y1)*scale/2;
  if(x*zoom+tx<12||x*zoom+tx>viewport.clientWidth-12)tx=viewport.clientWidth/2-x*zoom;
  if(y*zoom+ty<12||y*zoom+ty>viewport.clientHeight-12)ty=viewport.clientHeight/2-y*zoom;
  transform();schedulePdfQuality();
  findStatus.textContent=`${index+1} / ${findResults.length} · ${result.folio?'Folio '+result.folio:'Page '+result.page}`;
 }finally{jumpingToMatch=false}
}
async function searchPdf(){
 const query=normalizeFind(findInput.value);
 clearFind();
 if(!query)return;
 if(!pdf||loading){findStatus.textContent='Attends la fin du chargement du schéma.';return}
 const run=findRun,matches=[];
 let hasText=false;
 try{
  for(let number=1;number<=pdf.numPages;number++){
   if(run!==findRun||!backdrop.isConnected)return;
   if(number===1||number%15===0)findStatus.textContent=`Recherche dans le schéma… ${number}/${pdf.numPages}`;
   const source=await pdf.getPage(number);
   const metadata=folioMetadata(await source.getTextContent(),source);
   const result=findOnPage(metadata,query,number,source.getViewport({scale:1}).width);
   hasText||=result.hasText;
   matches.push(...result.matches);
   await new Promise(resolve=>setTimeout(resolve,0));
  }
  if(run!==findRun||!backdrop.isConnected)return;
  findResults=matches;
  if(!matches.length){
   findStatus.textContent=hasText?'Aucun résultat.':'Ce PDF ne contient pas de texte sélectionnable.';
   return;
  }
  findPrev.disabled=findNext.disabled=matches.length<2;
  findStatus.textContent=matches.length+' résultat'+(matches.length===1?'':'s');
  await showMatch(0);
 }catch(error){
  if(run===findRun&&backdrop.isConnected)findStatus.textContent='Recherche indisponible : '+error.message;
 }
}
findPrev.disabled=findNext.disabled=true;
findToggle.onclick=()=>setFindOpen(findForm.hidden);
findClose.onclick=()=>setFindOpen(false);
findInput.oninput=clearFind;
findForm.onkeydown=event=>{if(event.key==='Escape'){event.preventDefault();setFindOpen(false)}};
findForm.onsubmit=event=>{event.preventDefault();searchPdf()};
findPrev.onclick=()=>showMatch(findIndex<0?findResults.length-1:(findIndex-1+findResults.length)%findResults.length);
findNext.onclick=()=>showMatch((findIndex+1)%findResults.length);
function indexFolio(label,number){
 if(!label)return;const key=folioKey(label),previous=folioPages.get(key);
 if(previous&&previous!==number){folioPages.delete(key);ambiguousFolios.add(key)}else if(!ambiguousFolios.has(key))folioPages.set(key,number);
}
async function indexFolios(){
 if(folioIndexTask)return folioIndexTask;
 folioIndexTask=(async()=>{
  const labels=await pdf.getPageLabels().catch(()=>null);
  for(let n=1;n<=pdf.numPages;n++){
   if(!backdrop.isConnected)throw Error('Lecteur fermé.');
   const p=await pdf.getPage(n),metadata=folioMetadata(await p.getTextContent().catch(()=>({items:[]})),p);
   indexFolio(metadata.folio||labels?.[n-1],n);
   await new Promise(resolve=>setTimeout(resolve,0));
  }

 })().catch(error=>{folioIndexTask=null;throw error});return folioIndexTask;
}
async function findFolio(value){
 await indexFolios();const key=folioKey(value);
 if(ambiguousFolios.has(key))throw Error('Plusieurs folios portent ce numéro. Utilise le numéro de page PDF.');
 const number=folioPages.get(key);if(!number)throw Error('Folio '+value+' introuvable dans ce PDF.');return number;
}
function displayPageLabel(folio){
 const sequence=currentSequence(),index=sequence.findIndex(entry=>entry.number===page&&(entry.extra||null)===activeExtra);
 const position=index<0?page:index+1,total=sequence.length;
 pageLabel.textContent=activeExtra?'Folio ajouté · '+position+'/'+total:folio?folio+' · '+position+'/'+total:position+' / '+total;
 prev.disabled=index<=0;next.disabled=index>=total-1;addFolioButton.hidden=Boolean(activeExtra);
 if(deletableFolio()){if(!deleteFolioButton.isConnected)tools.append(deleteFolioButton)}
 else deleteFolioButton.remove();
 let positionOption=Array.from(folioMode.options).find(option=>option.value==='position');
 if(total>pdf.numPages&&!positionOption){positionOption=E('option','Position dans le plan');positionOption.value='position';folioMode.append(positionOption)}
 if(total===pdf.numPages&&positionOption){if(folioMode.value==='position')folioMode.value='page';positionOption.remove()}
 if(activeExtra&&!pickerModeChosen)folioMode.value='position';
 if(folio&&!pickerModeChosen&&!activeExtra)folioMode.value='folio';
 folioInput.value=folioMode.value==='position'?String(position):folioMode.value==='folio'?(folio||String(page)):String(page);
}
function pageWidth(){return Math.min(1250,Math.max(280,viewport.clientWidth-18))}
const pageCache=new Map(),renderTasks=new Set();
let detailSerial=0,pageSerial=0,prefetchTimer=null,navigating=false,navigationTarget=null,navigationExtra=null,queuedNavigation=null,links=[],historyStack=[],detailView=null;
function resizeInk(){
 const w=Math.max(1,viewport.clientWidth),h=Math.max(1,viewport.clientHeight),dpr=Math.max(1,window.devicePixelRatio||1);
 inkScale=Math.min(3,dpr,Math.sqrt(8000000/(w*h)),4096/w,4096/h);
 const width=Math.max(1,Math.round(w*inkScale)),height=Math.max(1,Math.round(h*inkScale));
 if(ink.width!==width||ink.height!==height){ink.width=width;ink.height=height}
}
function trimPageCache(){
 for(const [key,entry]of pageCache){
  if(pageCache.size<=3)break;
  if(entry.ready&&entry.number!==page&&entry.number!==navigationTarget){pageCache.delete(key);entry.canvas.width=entry.canvas.height=0}
 }
}
async function renderInto(p,canvas,view,transform,kind){
 const task=p.render({canvasContext:canvas.getContext('2d'),viewport:view,transform});
 task._ewKind=kind;renderTasks.add(task);task.onContinue=resume=>setTimeout(resume,0);
 try{await task.promise}finally{renderTasks.delete(task)}
}
function cancelDetail(){detailSerial++;for(const task of renderTasks)if(task._ewKind==='detail'){try{task.cancel()}catch(_){}}}
async function pageEntry(number){
 const target=pageWidth(),key=number+':'+target;
 if(pageCache.has(key)){const entry=pageCache.get(key);pageCache.delete(key);pageCache.set(key,entry);return entry.promise}
 const entry={number,ready:false,canvas:E('canvas')};
 entry.promise=(async()=>{
  const p=await pdf.getPage(number),natural=p.getViewport({scale:1}),base=p.getViewport({scale:target/natural.width});
  const w=Math.round(base.width),h=Math.round(base.height),ratio=Math.min(2,Math.max(1,window.devicePixelRatio||1),Math.sqrt(4000000/Math.max(1,w*h)));
  entry.canvas.width=Math.max(1,Math.round(w*ratio));entry.canvas.height=Math.max(1,Math.round(h*ratio));
  await renderInto(p,entry.canvas,p.getViewport({scale:entry.canvas.width/natural.width}),undefined,'base');
  if(!backdrop.isConnected)throw Error('Lecteur fermé.');
  entry.pdfPage=p;entry.width=w;entry.height=h;entry.links=await p.getAnnotations({intent:'display'}).catch(()=>[]);
  const metadata=folioMetadata(await p.getTextContent().catch(()=>({items:[]})),p);entry.folio=metadata.folio;indexFolio(entry.folio,number);
  entry.references=entry.folio?metadata.items.filter(item=>/^\d{2,4}(?:[.,]\d{1,3})?[-/]\d{1,2}$/.test(item.text)&&Number(item.text.split(/[-/]/).at(-1))>0).map(item=>({synthetic:true,folio:item.text.split(/[-/]/)[0],reference:item.text,box:item.box.map(value=>value*w/natural.width)})):[];entry.ready=true;trimPageCache();return entry;
 })().catch(error=>{pageCache.delete(key);entry.canvas.width=entry.canvas.height=0;throw error});
 pageCache.set(key,entry);return entry.promise;
}
function prefetchNeighbors(){
 clearTimeout(prefetchTimer);prefetchTimer=setTimeout(async()=>{
  const current=page;
  for(const number of [current+1,current-1]){
   if(!backdrop.isConnected||page!==current||navigating)return;
   if(number>=1&&number<=pdf.numPages)try{await pageEntry(number)}catch(_){}
  }
  trimPageCache();
 },250);
}
function bound(){const vw=viewport.clientWidth,vh=viewport.clientHeight,ww=baseW*zoom,hh=baseH*zoom;if(ww<=vw)tx=(vw-ww)/2;else tx=clamp(tx,vw-ww-35,35);if(hh<=vh)ty=(vh-hh)/2;else ty=clamp(ty,vh-hh-35,35)}
function positionDetail(){
 if(!detailView||detailCanvas.hidden)return;
 const factor=zoom/detailView.zoom,dx=tx+(detailView.left-detailView.tx)*factor,dy=ty+(detailView.top-detailView.ty)*factor;
 // A settled detail canvas has no scaled/composited ancestor: one backing pixel per screen pixel.
 detailCanvas.style.left=dx+'px';detailCanvas.style.top=dy+'px';
 detailCanvas.style.width=detailCanvas.width/detailView.dpr*factor+'px';detailCanvas.style.height=detailCanvas.height/detailView.dpr*factor+'px';
}
function transform(){bound();cancelDetail();stage.style.transform='translate('+tx+'px,'+ty+'px) scale('+zoom+')';if(!selectable.hidden)selectable.style.transform=stage.style.transform;positionDetail();zoomLabel.textContent=Math.round(zoom*100)+' %';paint()}
function setZoom(z,clientX,clientY){if(busy)return;const rect=viewport.getBoundingClientRect(),x=(clientX??(rect.left+rect.width/2))-rect.left,y=(clientY??(rect.top+rect.height/2))-rect.top;const nz=clamp(z,MIN_ZOOM,6),factor=nz/zoom;tx=x-(x-tx)*factor;ty=y-(y-ty)*factor;zoom=nz;transform();schedulePdfQuality()}
function schedulePdfQuality(delay=140){clearTimeout(qualityTimer);qualityTimer=setTimeout(()=>renderPdfAtZoom(),delay)}
async function renderPdfAtZoom(){
 if(!pdfPage||busy||!backdrop.isConnected)return;
 cancelDetail();const serial=detailSerial,p=pdfPage,snapshot={zoom,tx,ty};
 // Crop in screen coordinates. The sharp layer is a viewport sibling, never inside the scaled page.
 const margin=48,left=Math.max(tx,-margin),top=Math.max(ty,-margin);
 const right=Math.min(tx+baseW*zoom,viewport.clientWidth+margin),bottom=Math.min(ty+baseH*zoom,viewport.clientHeight+margin);
 const w=right-left,h=bottom-top;if(w<=0||h<=0)return;
 const dpr=Math.min(3,Math.max(1,window.devicePixelRatio||1),Math.sqrt(8000000/(w*h)),4095/w,4095/h);
 const pixelLeft=Math.floor(left*dpr),pixelTop=Math.floor(top*dpr);
 const canvas=E('canvas');canvas.width=Math.max(1,Math.ceil(right*dpr)-pixelLeft);canvas.height=Math.max(1,Math.ceil(bottom*dpr)-pixelTop);
 try{
  const view=p.getViewport({scale:baseW/p.getViewport({scale:1}).width*snapshot.zoom*dpr});
  await renderInto(p,canvas,view,[1,0,0,1,snapshot.tx*dpr-pixelLeft,snapshot.ty*dpr-pixelTop],'detail');
  if(serial!==detailSerial||p!==pdfPage||!backdrop.isConnected)return;
  if(activeCrop){
   const [x,y,right,bottom]=activeCrop,ctx=canvas.getContext('2d');
   ctx.globalCompositeOperation='destination-in';
   ctx.fillRect((snapshot.tx+x*baseW*snapshot.zoom)*dpr-pixelLeft,(snapshot.ty+y*baseH*snapshot.zoom)*dpr-pixelTop,
    (right-x)*baseW*snapshot.zoom*dpr,(bottom-y)*baseH*snapshot.zoom*dpr);
   ctx.globalCompositeOperation='destination-over';
   ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
  }
  detailCanvas.width=canvas.width;detailCanvas.height=canvas.height;
  detailCanvas.getContext('2d').drawImage(canvas,0,0);
  detailView={...snapshot,left:pixelLeft/dpr,top:pixelTop/dpr,dpr};detailCanvas.hidden=false;positionDetail();
 }catch(error){if(error?.name!=='RenderingCancelledException'&&serial===detailSerial&&backdrop.isConnected)setStatus('Affichage PDF : '+error.message,true)}
 finally{canvas.width=canvas.height=0}
}
function rememberView(){return{page,extra:activeExtra,zoom,tx,ty}}
function destinationView(dest){
 const type=dest?.[1]?.name,view=pdfPage.getViewport({scale:baseW/pdfPage.getViewport({scale:1}).width});
 if(type==='XYZ'){
  if(Number.isFinite(dest[4])&&dest[4]>0)zoom=clamp(dest[4]/view.scale,1,6);
  const [x,y]=view.convertToViewportPoint(Number.isFinite(dest[2])?dest[2]:pdfPage.view[0],Number.isFinite(dest[3])?dest[3]:pdfPage.view[3]);tx=8-x*zoom;ty=8-y*zoom;
 }else if(type==='FitH'||type==='FitBH'){
  const [,y]=view.convertToViewportPoint(pdfPage.view[0],Number.isFinite(dest[2])?dest[2]:pdfPage.view[3]);ty=8-y*zoom;
 }else if(type==='FitR'&&dest.slice(2,6).every(Number.isFinite)){
  const r=view.convertToViewportRectangle(dest.slice(2,6)),w=Math.abs(r[2]-r[0]),h=Math.abs(r[3]-r[1]);
  zoom=clamp(Math.min((viewport.clientWidth-16)/Math.max(1,w),(viewport.clientHeight-16)/Math.max(1,h)),1,6);tx=8-Math.min(r[0],r[2])*zoom;ty=8-Math.min(r[1],r[3])*zoom;
 }
}
async function renderPage(number=page,options={}){
 if(!selectable.hidden)closeTextSelection();
 const serial=++pageSerial;busy=true;refreshHistory();clearTimeout(qualityTimer);clearTimeout(prefetchTimer);cancelDetail();
 try{
  const entry=await pageEntry(number);if(serial!==pageSerial||!backdrop.isConnected)return false;
  if(options.recordHistory)historyStack.push(rememberView());if(options.back)historyStack.pop();
  const extra=options.extra?permittedExtras().find(folio=>folio.id===options.extra&&folio.source===number):null;
  if(options.extra&&!extra)throw Error('Ce folio ajouté est indisponible.');
  page=number;activeExtra=extra?.id||null;activeCrop=extra?.crop||null;pdfPage=extra&&!activeCrop?null:entry.pdfPage;baseW=entry.width;baseH=entry.height;
  pdfCanvas.width=entry.canvas.width;pdfCanvas.height=entry.canvas.height;
  const context=pdfCanvas.getContext('2d');
  if(activeCrop)paintCartouche(context,entry.canvas,activeCrop,pdfCanvas.width,pdfCanvas.height);
  else if(extra){context.fillStyle='#fff';context.fillRect(0,0,pdfCanvas.width,pdfCanvas.height)}
  else context.drawImage(entry.canvas,0,0);
  detailCanvas.hidden=true;detailView=null;
  stage.style.width=baseW+'px';stage.style.height=baseH+'px';resizeInk();
  const view=entry.pdfPage.getViewport({scale:baseW/entry.pdfPage.getViewport({scale:1}).width});
  links=extra?[]:entry.links.filter(a=>a.subtype==='Link'&&Array.isArray(a.rect)).map(a=>{const r=view.convertToViewportRectangle(a.rect);return{...a,box:[Math.min(r[0],r[2]),Math.min(r[1],r[3]),Math.max(r[0],r[2]),Math.max(r[1],r[3])]}}).concat(entry.references||[]);
  currentFolio=extra?null:entry.folio;displayPageLabel(currentFolio);backLink.disabled=!historyStack.length;
  zoom=1;tx=ty=0;if(options.restore){zoom=options.restore.zoom;tx=options.restore.tx;ty=options.restore.ty}else if(options.destination)destinationView(options.destination);
  load();transform();trimPageCache();return true;
 }catch(error){if(backdrop.isConnected)setStatus('Erreur PDF : '+error.message,true);return false}
 finally{if(serial===pageSerial){busy=loading||saving;refreshHistory();schedulePdfQuality(40);prefetchNeighbors()}}
}
async function goToPage(number,options={}){
 if(pointers.size){setStatus('Termine le geste avant de changer de folio.');return false}number=Math.trunc(Number(number));if(!pdf||!Number.isFinite(number)||number<1||number>pdf.numPages){setStatus('Choisis un folio entre 1 et '+(pdf?.numPages||1)+'.',true);return false}
 if(saving||navigating){queuedNavigation={number,options};return false}
 if(number===page&&activeExtra===(options.extra||null)&&!options.destination&&!options.restore){pagePicker.hidden=true;return true}
 navigating=true;navigationTarget=number;navigationExtra=options.extra||null;let success=false,savedMessage='';
 try{
  if(dirty){await save.onclick();if(dirty)return false;savedMessage=info.textContent}
  if(!folioForm.hidden)cancelFolio();
  success=await renderPage(number,options);
  if(success){pagePicker.hidden=true;selectMode('navigate');if(savedMessage)setStatus('Folio '+page+' affiché. '+savedMessage)}
  return success;
 }finally{
  navigating=false;navigationTarget=navigationExtra=null;if(!success)queuedNavigation=null;flushNavigation();
 }
}
function flushNavigation(){if(!navigating&&!saving&&queuedNavigation){const pending=queuedNavigation;queuedNavigation=null;goToPage(pending.number,pending.options).catch(error=>setStatus(error.message,true))}}
function moveInSequence(offset,edge){
 const sequence=currentSequence();
 const queued=queuedNavigation||{number:navigationTarget||page,options:{extra:navigationTarget?navigationExtra:activeExtra}};
 const index=sequence.findIndex(entry=>entry.number===queued.number&&(entry.extra||null)===(queued.options.extra||null));
 const target=sequence[edge==='start'?0:edge==='end'?sequence.length-1:index+offset];
 if(target)goToPage(target.number,{extra:target.extra});
}
function hitPdfLink(point){
 if(point.inside===false)return;
 if(!ink.classList.contains('ew-ink-original')){
  const arrows=otherDrawings();
  const link=[...arrows,...items].reverse().find(o=>o.k==='folio-arrow'&&hit(o,point.x,point.y,baseW,baseH,zoom,ink.getContext('2d')));
  if(link)return {arrow:link.target,extra:link.extra};
 }
 const x=point.x*baseW,y=point.y*baseH,pad=12/zoom,hits=links.filter(a=>x>=a.box[0]-pad&&x<=a.box[2]+pad&&y>=a.box[1]-pad&&y<=a.box[3]+pad);
 return hits.find(a=>!a.synthetic&&x>=a.box[0]&&x<=a.box[2]&&y>=a.box[1]&&y<=a.box[3])||hits.sort((a,b)=>Math.hypot((a.box[0]+a.box[2])/2-x,(a.box[1]+a.box[3])/2-y)-Math.hypot((b.box[0]+b.box[2])/2-x,(b.box[1]+b.box[3])/2-y))[0];
}
async function followLink(link){
 const origin=pageSerial;
 try{
  if(link.arrow){await goToPage(link.arrow,{extra:link.extra,recordHistory:true});return}
  if(link.synthetic){setStatus('Recherche du folio '+link.folio+'…');const number=await findFolio(link.folio);if(backdrop.isConnected&&origin===pageSerial&&mode==='navigate')await goToPage(number,{recordHistory:true});return}
  if(link.dest){
   const dest=typeof link.dest==='string'?await pdf.getDestination(link.dest):link.dest;
   if(!Array.isArray(dest))throw Error('Ce renvoi ne contient pas de folio valide.');
   const ref=dest[0],index=Number.isInteger(ref)?ref:await pdf.getPageIndex(ref);
   if(backdrop.isConnected&&origin===pageSerial&&mode==='navigate')await goToPage(index+1,{destination:dest,recordHistory:true});return;
  }
  const action=link.action;
  if(action==='GoBack'){backLink.onclick();return}
  const number=action==='NextPage'?page+1:action==='PrevPage'?page-1:action==='FirstPage'?1:action==='LastPage'?pdf.numPages:null;
  if(number!==null){await goToPage(number,{recordHistory:true});return}
  if(link.url){const url=new URL(link.url,location.href);if(['https:','http:','mailto:'].includes(url.protocol)){window.open(url.href,'_blank','noopener,noreferrer');return}}
  setStatus('Ce type de lien PDF n’est pas pris en charge.',true);
 }catch(error){setStatus('Renvoi PDF : '+error.message,true)}
}
function norm(p){const b=stage.getBoundingClientRect();const x=(p.clientX-b.left)/b.width,y=(p.clientY-b.top)/b.height;return{x:clamp(x),y:clamp(y),inside:x>=0&&x<=1&&y>=0&&y<=1}}
function middle(){const a=[...pointers.values()];return{x:(a[0].clientX+a[1].clientX)/2,y:(a[0].clientY+a[1].clientY)/2}}
function distance(){const a=[...pointers.values()];return Math.hypot(a[0].clientX-a[1].clientX,a[0].clientY-a[1].clientY)}
function objectAt(point){return [...items].reverse().find(o=>hit(o,point.x,point.y,baseW,baseH,zoom,ink.getContext('2d')))}
let tapAction=null;
ink.addEventListener('pointerdown',e=>{
 if(busy||!textForm.hidden||e.button!==0)return;
 ink.setPointerCapture(e.pointerId);pointers.set(e.pointerId,{clientX:e.clientX,clientY:e.clientY});
 if(pointers.size===2){
  if(drag)items=JSON.parse(currentState);
  draft=pan=drag=tapAction=null;
  gesture={distance:distance(),zoom,mid:middle(),tx,ty};paint();return;
 }
 if(pointers.size>2)return;
 const point=norm(e);
 if(mode==='navigate'){pan={x:e.clientX,y:e.clientY,tx,ty,moved:false};return}
 if(!point.inside)return;
 if(mode==='select'){
  if(groupingIds){tapAction={mode:'group',x:e.clientX,y:e.clientY};return}
  selectedId=objectAt(point)?.id||null;
  drag=selectedId?{x:point.x,y:point.y,list:members()}:null;
  refreshSelection();paint();return;
 }
 if(mode==='erase'||mode==='text'||mode==='bubble'||mode==='photo'||mode==='paste'){tapAction={mode,x:e.clientX,y:e.clientY};return}
 const highlight=mode==='highlight';
 draft={k:mode,id:crypto.randomUUID(),x:point.x,y:point.y,x2:point.x,y2:point.y,pts:[[point.x,point.y]],color:color.value,width:Number(stroke.value)*(highlight?.004:.001)};
 paint();
});
ink.addEventListener('pointermove',e=>{
 if(!pointers.has(e.pointerId)){if(mode==='navigate')ink.style.cursor=hitPdfLink(norm(e))?'pointer':'grab';return}
 pointers.set(e.pointerId,{clientX:e.clientX,clientY:e.clientY});
 if(pointers.size>=2){
  if(!gesture)return;
  const mid=middle(),factor=distance()/Math.max(1,gesture.distance),target=clamp(gesture.zoom*factor,MIN_ZOOM,6);
  const rect=viewport.getBoundingClientRect(),cx=gesture.mid.x-rect.left,cy=gesture.mid.y-rect.top,nx=mid.x-rect.left,ny=mid.y-rect.top;
  zoom=target;tx=nx-(cx-gesture.tx)*(target/gesture.zoom);ty=ny-(cy-gesture.ty)*(target/gesture.zoom);transform();return;
 }
 if(pan){
  if(Math.hypot(e.clientX-pan.x,e.clientY-pan.y)>9)pan.moved=true;
  if(pan.moved){tx=pan.tx+e.clientX-pan.x;ty=pan.ty+e.clientY-pan.y;transform();schedulePdfQuality()}
  return;
 }
 if(drag){const point=norm(e);drag.list.forEach(o=>translateObject(o,point.x-drag.x,point.y-drag.y));drag.x=point.x;drag.y=point.y;paint();return}
 if(!draft)return;
 const point=norm(e);draft.x2=point.x;draft.y2=point.y;
 if(draft.k==='pen'||draft.k==='highlight')draft.pts.push([point.x,point.y]);paint();
});
function finish(e){
 if(!pointers.delete(e.pointerId))return;
 if(gesture){if(!pointers.size){gesture=null;schedulePdfQuality()}return}
 if(e.type!=='pointerup'){
  if(drag)items=JSON.parse(currentState);
  draft=pan=drag=tapAction=null;paint();return;
 }
 if(pan){
  const {x,y,moved}=pan,dx=e.clientX-x,dy=e.clientY-y;pan=null;
  if(!moved&&Math.hypot(dx,dy)<=12){const link=hitPdfLink(norm(e));if(link)followLink(link)}
  else if(e.pointerType==='touch'&&zoom<=1&&baseW*zoom<=viewport.clientWidth&&Math.abs(dx)>=65&&Math.abs(dx)>1.5*Math.abs(dy)){
   moveInSequence(dx<0?1:-1);
  }
  schedulePdfQuality();return;
 }
 if(drag){drag=null;if(JSON.stringify(items)!==currentState)mutate('Annotation déplacée');return}
 if(tapAction){
  const action=tapAction;tapAction=null;const point=norm(e);
  if(!point.inside||Math.hypot(e.clientX-action.x,e.clientY-action.y)>14)return;
  if(action.mode==='photo'&&pendingPhoto){
   const {source,ratio}=pendingPhoto;
   const w=Math.min(.70,.70*baseH*ratio/baseW),h=w*baseW/(ratio*baseH);
   const object={k:'photo',id:crypto.randomUUID(),source,w,h,x:clamp(point.x,w/2,1-w/2),y:clamp(point.y,h/2,1-h/2)};
   items.push(object);selectMode('select');selectedId=object.id;mutate('Photo ajoutée');return;
  }
  if(action.mode==='paste'){pasteSelection(point);return}
  const object=objectAt(point);
  if(action.mode==='group'){
   if(!object||!groupingIds)return;
   const group=members(object),remove=group.every(item=>groupingIds.has(item.id));
   for(const item of group){
    if(item.id===selectedId)continue;
    if(remove)groupingIds.delete(item.id);else groupingIds.add(item.id);
   }
   refreshSelection();paint();return;
  }
  if(action.mode==='text'||action.mode==='bubble'){editText(point,object?.k===action.mode?object:null,action.mode);return}
  if(object){items=items.filter(o=>o!==object);mutate('Annotation effacée')}
  else setStatus('Touchez une annotation pour l’effacer.');
  return;
 }
 if(draft){
  const completed=draft;draft=null;
  if(Math.hypot(completed.x-completed.x2,completed.y-completed.y2)>=.001){items.push(completed);mutate('Annotation ajoutée')}
  else paint();
 }
}
for(const type of ['pointerup','pointercancel','lostpointercapture'])ink.addEventListener(type,finish);
ink.addEventListener('dblclick',e=>{if(mode==='navigate')setZoom(zoom<2?zoom*2:1,e.clientX,e.clientY);else if(mode==='select'&&selected()?.k==='text')editText(null,selected())});
viewport.addEventListener('wheel',e=>{if(!e.ctrlKey&&Math.abs(e.deltaY)<5)return;e.preventDefault();setZoom(zoom*(e.deltaY<0?1.12:1/1.12),e.clientX,e.clientY)},{passive:false});
// Toolbars, symbol forms and the folio picker also resize the viewport without a window resize.
const viewportObserver=typeof ResizeObserver==='function'?new ResizeObserver(()=>{if(!backdrop.isConnected)return;resizeInk();transform();schedulePdfQuality(40)}):null;
viewportObserver?.observe(viewport);
minus.onclick=()=>setZoom(zoom/1.4);plus.onclick=()=>setZoom(zoom*1.4);fit.onclick=()=>{if(!busy){zoom=1;tx=ty=0;transform();schedulePdfQuality()}};window.addEventListener('resize',()=>{resizeInk();transform();schedulePdfQuality()},{signal:(()=>{const ctl=new AbortController();backdrop._resizeCtl=ctl;return ctl.signal})()});
function ownPageRows(targetVisibility){
 return pageRows().filter(row=>row.author_id===user.id&&row.visibility===targetVisibility);
}
function ownPageObjects(targetVisibility=visibility.value){
 return ownPageRows(targetVisibility).flatMap(row=>decode(row.content)||[]);
}
function objectsForSave(extraFolio){
 const previous=ownPageObjects();
 if(activeExtra){
  const retained=previous.filter(o=>o.k!=='extra-ink'||o.folio!==activeExtra);
  return items.length?[...retained,{k:'extra-ink',folio:activeExtra,items}]:retained;
 }
 return [...previous.filter(isFolioRecord),...items,...(extraFolio?[extraFolio]:[])];
}
async function writeAnnotations(objects,targetVisibility=visibility.value){
 if(saving)return false;
 saving=true;busy=true;
 const controls=[...dock.querySelectorAll('button,input,select'),...folioForm.querySelectorAll('button,select')].map(element=>({element,disabled:element.disabled}));
 controls.forEach(({element})=>{element.disabled=true});
 try{
  const content=PREFIX+JSON.stringify(objects);
  if(saveAnnotations){
   const saved=await saveAnnotations(page,targetVisibility,content,rows);
   rows=saved.rows;load(true);setStatus(saved.message);
  }else{
   let result;
   const target=ownPageRows(targetVisibility)[0];
   if(target)result=await sb.from('annotations').update({content}).eq('id',target.id).eq('author_id',user.id).select().single();
   else result=await sb.from('annotations').insert({document_id:doc.id,author_id:user.id,page,visibility:targetVisibility,content}).select().single();
   if(result.error)throw result.error;
   const refreshed=await sb.from('annotations').select('*').eq('document_id',doc.id);
   if(refreshed.error)throw refreshed.error;rows=refreshed.data||[];load(true);setStatus('Corrections enregistrées.');
  }
  return true;
 }catch(err){setStatus('Enregistrement impossible : '+err.message,true);return false}
 finally{
  saving=false;busy=false;
  controls.forEach(({element,disabled})=>{element.disabled=disabled});refreshHistory();refreshSelection();flushNavigation();
 }
}
save.onclick=async()=>{
 if(!dirty){setStatus('Aucune modification à enregistrer.');return}
 await writeAnnotations(objectsForSave());
};
folioForm.onsubmit=async event=>{
 event.preventDefault();
 if(busy||activeExtra||!folioForm.reportValidity())return;
 const source=page;
 const after={start:0,before:page-1,after:page,end:pdf.numPages,number:Number(folioAfter.value)}[folioWhere.value];
 const folio={k:'extra-folio',id:crypto.randomUUID(),created:new Date().toISOString(),after};
 if(!await writeAnnotations(objectsForSave(folio)))return;
 cancelFolio();
 if(await goToPage(source,{extra:folio.id}))setStatus('Folio ajouté. Tu peux dessiner dessus.');
};
deleteFolioButton.onclick=async()=>{
 if(busy||navigating||!textForm.hidden||pointers.size)return;
 const folio=deletableFolio();
 if(!folio||!confirm('Supprimer ce folio ajouté et tout ce qui a été placé dessus ?'))return;
 const index=currentSequence().findIndex(entry=>entry.extra===folio.id);
 const retained=ownPageObjects(folio.visibility).filter(o=>
  !(o.k==='extra-folio'&&o.id===folio.id)&&!(o.k==='extra-ink'&&o.folio===folio.id));
 navigating=true;
 let saved;
 try{saved=await writeAnnotations(retained,folio.visibility)}
 finally{navigating=false}
 if(!saved){flushNavigation();return}
 queuedNavigation=null;
 historyStack=historyStack.filter(entry=>entry.extra!==folio.id);
 const sequence=currentSequence(),target=sequence[Math.max(0,Math.min(index,sequence.length-1))];
 if(await goToPage(target.number,{extra:target.extra}))setStatus('Folio ajouté supprimé.');
};
if(refreshAnnotations)window.addEventListener('ew-offline-change',async()=>{
 if(dirty||busy||pointers.size||!textForm.hidden||!folioForm.hidden||!backdrop.isConnected)return;
 try{
  const state=await refreshAnnotations();
  if(dirty||busy||pointers.size||!textForm.hidden||!folioForm.hidden||!backdrop.isConnected)return;
  if(JSON.stringify(rows)!==JSON.stringify(state.rows)){
   rows=state.rows;
   if(activeExtra&&!permittedExtras().some(folio=>folio.id===activeExtra))await goToPage(page);
   else{load(true);displayPageLabel(currentFolio)}
  }
  setStatus(state.message);
 }catch(err){setStatus(err.message,true)}
},{signal:backdrop._resizeCtl.signal});
let textLayerTask;
function selectedFolioText(){
 const selection=window.getSelection();
 if(!selection||selection.isCollapsed||!selectable.contains(selection.anchorNode)||!selectable.contains(selection.focusNode))return '';
 return selection.toString().trim();
}
function updateFolioTextButtons(){
 if(selectable.hidden)return;
 copyPlainBtn.disabled=placePlainBtn.disabled=!selectedFolioText();
}
function closeTextSelection(){
 if(selectedFolioText())window.getSelection().removeAllRanges();
 selectable.hidden=selectionTools.hidden=true;
 viewport.classList.remove('ew-selecting-pdf-text');
 selectTextToggle.setAttribute('aria-pressed','false');
 textLayerTask?.cancel();
 textLayerTask=null;
 pdfText.replaceChildren();addedText.replaceChildren();
 copyPlainBtn.disabled=placePlainBtn.disabled=true;
}
function appendSelectableAnnotations(){
 if(showOriginal)return;
 const ctx=ink.getContext('2d');
 for(const item of [...otherDrawings(),...items]){
  if(item.k==='text'&&item.text){
   const size=textSize(item,baseW),span=E('span',item.text);
   span.style.left=item.x*baseW+'px';span.style.top=item.y*baseH+'px';
   span.style.fontSize=size+'px';span.style.transform='rotate('+(item.rotation||0)+'deg) translateY(-50%)';
   addedText.append(span);
  }else if(item.k==='bubble'&&item.text){
   const {x,y,pad,step,width}=bubbleBox(ctx,item,baseW,baseH),span=E('span',item.text);
   span.style.left=x+pad+'px';span.style.top=y+pad+'px';
   span.style.fontSize=step/1.25+'px';span.style.width=width-pad*2+'px';
   span.style.lineHeight=step+'px';span.style.whiteSpace='pre-wrap';span.style.overflowWrap='anywhere';
   addedText.append(span);
  }
 }
}
selectTextToggle.onclick=async()=>{
 if(!selectable.hidden){closeTextSelection();setStatus('Mode navigation');return}
 if(!pdf||busy||pointers.size)return;
 if(!textForm.hidden){setStatus('Valide ou annule le texte en cours.');return}
 selectMode('navigate');
 if(!findForm.hidden){findForm.hidden=true;findToggle.setAttribute('aria-expanded','false');clearFind()}
 pagePicker.hidden=library.hidden=true;
 selectable.hidden=selectionTools.hidden=false;
 viewport.classList.add('ew-selecting-pdf-text');
 selectTextToggle.setAttribute('aria-pressed','true');
 selectable.style.transform=stage.style.transform;
 selectable.style.width=baseW+'px';selectable.style.height=baseH+'px';
 appendSelectableAnnotations();
 setStatus('Sélectionne le texte sur le folio.');
 if(!pdfPage||activeCrop){
  if(!addedText.childElementCount)setStatus('Ce folio ne contient pas de texte sélectionnable.');
  return;
 }
 const view=pdfPage.getViewport({scale:baseW/pdfPage.getViewport({scale:1}).width});
 pdfText.style.setProperty('--scale-factor',view.scale);
 const task=window.pdfjsLib.renderTextLayer({textContentSource:pdfPage.streamTextContent(),container:pdfText,viewport:view});
 textLayerTask=task;
 try{
  await task.promise;
  if(task===textLayerTask&&!pdfText.querySelector('span')&&!addedText.childElementCount)
   setStatus('Ce folio ne contient pas de texte sélectionnable.');
 }catch(err){
  if(task===textLayerTask&&!addedText.childElementCount)setStatus('Texte PDF indisponible.',true);
 }
};
function storePlainText(text){
 if(readOnly||!text)return false;
 const font=Number(fontSize.value)/Math.max(1,baseW);
 const lines=text.split(/\r?\n/).map(line=>line.trim()).filter(Boolean);
 const step=font*baseW/baseH*1.35;
 if(lines.length>Math.floor(.90/step)||lines.some(line=>line.length>textInput.maxLength))return false;
 const groupId=lines.length>1?crypto.randomUUID():null;
 const objects=lines.map((line,index)=>({
  k:'text',x:.05,y:.05+step*index,text:line,color:color.value,fontSize:font,
  ...(groupId?{groupId,grouped:true}:{})
 }));
 if(!objects.length)return false;
 clipboard={objects,anchor:{x:objects[0].x,y:objects[0].y},plainText:true};
 refreshHistory();return true;
}
document.addEventListener('selectionchange',updateFolioTextButtons,{signal:backdrop._resizeCtl.signal});
document.addEventListener('copy',()=>{
 const text=selectedFolioText();
 if(text)storePlainText(text);
},{signal:backdrop._resizeCtl.signal});
copyPlainBtn.onclick=async()=>{
 const text=selectedFolioText();
 if(!text)return;
 storePlainText(text);
 try{await navigator.clipboard.writeText(text);setStatus('Texte copié.')}
 catch(_){
  const copied=selectedFolioText()&&document.execCommand('copy');
  setStatus(copied?'Texte copié.':'Utilise « Copier » dans le menu de sélection du téléphone.');
 }
};
placePlainBtn.onclick=()=>{
 const text=selectedFolioText();
 if(!text)return;
 if(storePlainText(text))armPaste();
 else setStatus('Choisis un passage plus court pour le placer sur le folio.',true);
};
function keyboardNavigation(event){
 if(!selectable.hidden){
  if(event.key==='Escape'){event.preventDefault();closeTextSelection();selectTextToggle.focus()}
  return;
 }
 if(event.defaultPrevented||event.isComposing||event.altKey||event.shiftKey||!pdf||loading)return;
 if(!textForm.hidden||!folioForm.hidden||!photoTools.hidden||!pagePicker.hidden||!library.hidden)return;
 const target=event.target;
 if(target instanceof HTMLElement&&(target.isContentEditable||target.closest('input,textarea,select,[role="slider"],[role="textbox"]')))return;
 // A form or dialog opened over the drawing takes priority over page navigation.
 if(document.querySelector('dialog[open]')||
  [...document.querySelectorAll('.ew-editor-backdrop,.modal-bg,.ew-symbol-manager')].at(-1)!==backdrop)return;
 if(event.ctrlKey||event.metaKey){
  if(event.repeat)return;
  const key=event.key.toLowerCase();
  if((key==='c'&&copySelection())||(key==='v'&&armPaste()))event.preventDefault();
  return;
 }
 if(event.key==='Escape'&&mode==='paste'){event.preventDefault();selectMode('select');return}
 const action={ArrowLeft:[-1],PageUp:[-1],ArrowRight:[1],PageDown:[1],Home:[0,'start'],End:[0,'end']}[event.key];
 if(!action)return;
 event.preventDefault();moveInSequence(...action);
}
prev.setAttribute('aria-keyshortcuts','ArrowLeft PageUp');
next.setAttribute('aria-keyshortcuts','ArrowRight PageDown');
document.addEventListener('keydown',keyboardNavigation,{signal:backdrop._resizeCtl.signal});
prev.onclick=()=>moveInSequence(-1);next.onclick=()=>moveInSequence(1);
pageLabel.onclick=()=>{if(!selectable.hidden)closeTextSelection();if(!findForm.hidden){findForm.hidden=true;findToggle.setAttribute('aria-expanded','false');clearFind()}pagePicker.hidden=!pagePicker.hidden;displayPageLabel(currentFolio);if(!pagePicker.hidden)folioInput.focus()};
pagePicker.onsubmit=async e=>{e.preventDefault();try{
 if(folioMode.value==='position'){
  const target=currentSequence()[Number(folioInput.value)-1];
  if(!target)throw Error('Position introuvable.');
  await goToPage(target.number,{extra:target.extra,recordHistory:true});return;
 }
 const number=folioMode.value==='folio'?(setStatus('Recherche du folio…'),await findFolio(folioInput.value)):Number(folioInput.value);await goToPage(number,{recordHistory:true})}catch(error){setStatus(error.message,true)}};folioCancel.onclick=()=>{pagePicker.hidden=true};
backLink.onclick=()=>{const previous=historyStack.at(-1);if(previous)goToPage(previous.page,{extra:previous.extra,restore:previous,back:true})};
function stagedText(){
 return !textForm.hidden&&textTarget&&textInput.value.trim()!==(textTarget.item?.text||'');
}
// Android may offer to reload the page while the user is pulling down the shade.
if(!readOnly)window.addEventListener('beforeunload',event=>{
 if(!backdrop.isConnected||!(dirty||saving||stagedText()||draft||drag))return;
 event.preventDefault();
 event.returnValue=true;
},{signal:backdrop._resizeCtl.signal});
let choosing=false;
async function leaveChanges(continuation){
 if(saving||choosing)return;
 if(dirty||stagedText()){
  choosing=true;
  const choice=window.EW_UNSAVED?await window.EW_UNSAVED.ask():confirm('Fermer sans enregistrer ?')?'discard':'cancel';
  choosing=false;
  if(!backdrop.isConnected||choice==='cancel')return;
  if(choice==='save'){
   if(stagedText()){
    if(!textInput.value.trim()||!textForm.reportValidity()){
     setStatus('Saisis un texte avant de l’enregistrer.',true);textInput.focus();return;
    }
    textForm.requestSubmit();
   }
   await save.onclick();
   if(dirty)return;
  }
 }
 continuation();
}
visibility.onchange=()=>{
 const next=visibility.value;
 visibility.value=next==='shared'?'personal':'shared';
 leaveChanges(()=>{cancelText();if(!folioForm.hidden)cancelFolio();visibility.value=next;load()});
};
function end(){
 findRun++;
 if(!selectable.hidden)closeTextSelection();
 viewportObserver?.disconnect();clearTimeout(qualityTimer);clearTimeout(prefetchTimer);pageSerial++;cancelDetail();
 for(const task of renderTasks){try{task.cancel()}catch(_){}}
 for(const entry of pageCache.values())entry.canvas.width=entry.canvas.height=0;
 photoCache.clear();pageCache.clear();detailCanvas.width=detailCanvas.height=0;pdfCanvas.width=pdfCanvas.height=0;ink.width=ink.height=0;
 loadingTask?.destroy().catch(()=>{});backdrop._resizeCtl?.abort();backdrop.remove();
 document.body.classList.remove('ew-editing');onClose?.();
}
close.onclick=()=>leaveChanges(end);
try{
 loading=busy=true;refreshHistory();progress.hidden=false;progress.removeAttribute('value');
 setStatus('Chargement du schéma…');
 const source=pdfData?{data:pdfData}:await docUrl(doc);if(!backdrop.isConnected)return;
 loadingTask=window.pdfjsLib.getDocument(source);
 loadingTask.onProgress=({loaded,total})=>{if(total>0&&loaded<total)progress.value=Math.min(100,loaded/total*100);else progress.removeAttribute('value')};
 pdf=await loadingTask.promise;if(!backdrop.isConnected)return;folioInput.max=String(pdf.numPages);if(annotationRows){rows=annotationRows}else{const r=await sb.from('annotations').select('*').eq('document_id',doc.id);if(r.error)throw r.error;rows=r.data||[]}page=clamp(Math.trunc(Number(initialPage))||1,1,pdf.numPages);if(readOnly){if(await renderPage())selectMode('navigate');return}const catalog=catalogRows?{data:catalogRows}:await sb.from('electrical_symbols').select('id,slug,name,category,paths,active').order('category').order('name');if(catalog.error){symbolCatalog=[...BUILTIN_SYMBOLS];setStatus('Symboles intégrés disponibles (connexion bibliothèque momentanément indisponible).')}
else{const fromDb=catalog.data||[];symbolCatalog=mergeCatalog(fromDb);}
renderCatalog();if(await renderPage())selectMode('navigate');
 if(refreshCatalog)refreshCatalog().then(fresh=>{if(fresh&&backdrop.isConnected&&!catalogManaged){symbolCatalog=mergeCatalog(fresh);renderCatalog()}}).catch(console.error);}catch(e){if(backdrop.isConnected)setStatus('Erreur de chargement : '+e.message,true)}finally{loading=busy=false;progress.hidden=true;refreshHistory()}
}
function mergeCatalog(rows=[]){return [...rows.filter(s=>Array.isArray(s.paths)&&s.paths.length),...BUILTIN_SYMBOLS.filter(s=>!rows.some(r=>r.slug===s.slug))]}
window.EW_PDF_EDITOR={open,exportCorrections,catalog:mergeCatalog,drawSymbol:renderSym};
})();
