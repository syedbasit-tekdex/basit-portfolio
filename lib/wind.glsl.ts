/** One family of lines for the whole site: evenly spaced air flowing round whatever stands in the middle. */
export const WIND = `
float hairline(float f,float px){ float w=max(fwidth(f),1e-5); float d=abs(fract(f-.5)-.5); return clamp(px*.5+.5-d/w,0.,1.)*smoothstep(.55,.22,w); }
// flow over a man: returns the height the line had before it met him
float overMan(vec2 c){ float dx=c.x-812.; float hump=930./(1.+pow(abs(dx)/980.,4.))+850.*exp(-pow(dx/440.,2.)); float e=1960.-c.y,H=2700.,n=e; for(int i=0;i<5;i++){ float k=hump*exp(-n/H); n-=(n+k-e)/max(1.-k/H,.35); n=clamp(n,-300.,6000.); } return n; }
float aroundDisc(vec2 c,float R){ float r2=max(dot(c,c),R*R*.7); return c.y*(1.-R*R/r2); }
float gust(float x,float id,float t){ float s=fract(sin(id*91.7)*4375.5); return pow(fract(x*(.35+s*.2)-t*(.05+.05*s)+s*7.),18.)*step(.45,fract(s*13.)); }
`;
export const STATUE = `
// him at night: one lamp from the left, the rest falls into the dark, a thin red edge on the far side
vec3 lowkey(vec3 N,vec3 V,float lum,float eyes,float edge,vec3 red){ float w=clamp((dot(N,normalize(vec3(-.80,.34,.48)))+.12)/1.12,0.,1.); float l=pow(lum,1.18); vec3 c=vec3(1.,.975,.95)*l*(.045+1.55*pow(w,1.55)); c+=vec3(lum*.55)*eyes; c+=red*(edge*smoothstep(-.05,.55,N.x)*(.45+1.2*lum)); return c; }
// the photograph itself, relit softly so he stays human when he turns
vec3 flesh(vec3 N,vec3 V,float lum,vec3 red){ float w=clamp((dot(N,normalize(vec3(-.55,.42,.72)))+.45)/1.45,0.,1.); float F=pow(1.-clamp(dot(N,V),0.,1.),3.5); return vec3(1.,.985,.97)*lum*(.22+1.02*w*w)+red*F*smoothstep(.2,1.,N.x)*.35; }
`;
