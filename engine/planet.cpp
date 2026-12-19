// Orthographic orbit with a camera basis supplied per frame. Blue Marble, July.
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <vector>
#include <dispatch/dispatch.h>
using namespace std;
const int w=1080,h=1920,tw=4096,th=2048;
const float pi=M_PI;
inline float sat(float x){return min(1.f,max(x,0.f));}
inline float mix(float a,float b,float q){return a+q*(b-a);}
struct V{float x,y,z;
 V operator*(float q)const{return {q*x,q*y,q*z};}
 V operator+(V b)const{return{x+b.x,y+b.y,z+b.z};}
};
inline V blend(V a,V b,float q){return a*(1-q)+b*q;}
V tex[th+1][tw+1];unsigned char pixels[h][w][4];
inline V get(float u,float v){
 int m=int(u),n=int(v);
 return blend(blend(tex[n][m],tex[n][m+1],u-m),blend(tex[n+1][m],tex[n+1][m+1],u-m),v-n);
}
int main(){
 FILE* fp=fopen("earth.rgb","rb");if(!fp)return 2;
 for(int y=0;y<th;y++){
 for(int x=0;x<tw;x++){
 float r=getc(fp),g=getc(fp),b=getc(fp);
 float sea=sat((b-r-3)/14.f)*sat((b-g+1)/9.f);
 V water=blend({11,39,158},{29,189,239},sat(.045f+g/99+b*.001f));
 V land=blend({9,166,127},{176,245,104},sat(.18f+g*.0066f));
 land=blend(land,{255,176,105},sat((r-g+3)*.046f+r*.0018f));
 land=blend(land,{241,251,255},sat((b-96)/112));
 tex[y][x]=blend(land,water,sea);
 }tex[y][tw]=tex[y][0];}
 fclose(fp);copy(tex[th-1],tex[th-1]+tw+1,tex[th]);
 V right,up,front;float cx,cy,R;
 while(scanf("%f%f%f%f%f%f%f%f%f%f%f%f",&cx,&cy,&R,&right.x,&right.y,&right.z,&up.x,&up.y,&up.z,&front.x,&front.y,&front.z)==12){
 dispatch_apply(h,dispatch_get_global_queue(QOS_CLASS_USER_INITIATED,0),^(size_t y){
 float fy=(cy-y)/R;
 for(int x=0;x<w;x++){
 float fx=(x-cx)/R,rr=fx*fx+fy*fy,d=sqrtf(rr),a=sat((1-d)*R+.5f);
 V sky=blend({70,84,251},{121,215,255},sat((float)y/h+.17f-(x*.00021f)));
 sky=blend(sky,{205,249,255},sat(1.37f-d)*1.28f);
 // Violet sky and two separate light sources outside the limb.
 float glow=sat(1.f-(d-1.f)*2.f);
 sky=blend({5,9,35},{29,27,94},sat(.58f+.46f*fx-.3f*fy));
 sky=blend(sky,{33,80,219},glow*glow*.65f);
 float edge=expf(-max(0.f,d-1.f)*24);
 sky=blend(sky,blend({72,224,255},{231,122,239},sat(.4f+.58f*fx-.42f*fy)),edge*.93f);
 V col=sky;
 if(a>0){
 float z=sqrtf(max(0.f,1-rr));V n=front*z+right*fx+up*fy;
 float u=atan2f(n.x,n.z)*(tw*.5f/pi)+tw*.5f,v=acosf(clamp(n.y,-1.f,1.f))*th/pi;
 u=clamp(u,0.f,tw-.001f);v=clamp(v,0.f,th-.001f);
 V b=get(u,v);
 // Soft cyan shore wash.
 if (b.z>b.x+40 && b.z>b.y+12) {
   float coast=0;
   for(int k=0;k<4;k++) {
    V nbor=tex[max(0,min(th,(int)v+(k==2?5:k==3?-5:0)))][((int)u+(k==0?5:k==1?-5:0)+tw)%tw];
    coast+=sat((nbor.y-nbor.z+6.f)*.04f);
   }
   b=blend(b,{67,244,245},min(1.f,.24f*coast));
 }
 float light=sat((-.46f*fx+.59f*fy+.66f*z)*.67f+.36f);
 b=b*(.42f+.69f*light)+V{23,12,69}*(1-light);
 float spec=sat(-.26f*fx+.35f*fy+.899f*z);
 b=blend(b,{255,255,250},powf(spec,25)*.18f);
 float gx=fabsf(remainderf(u*18.f/tw,1.f))*R*.349f*sqrtf(max(0.f,1-n.y*n.y));
 float gy=fabsf(remainderf(v*9.f/th,1.f))*R*.349f;
 b=blend(b,{242,255,252},sat(1.4f-min(gx,gy))*z*.22f);
 float fresnel=(1.f-z)*(1.f-z);
 b=blend(b,blend({63,229,255},{233,117,254},sat(.29f+.62f*fx-.37f*fy)),fresnel*.93f);
 b=blend(b,{156,255,239},sat(1.f-abs(d-.973f)*170.f)*.32f);
 b=blend(b,{240,255,255},sat((d-.984f)*64)*.9f);
 col=blend(sky,b,a);
 }
 if(d>1.005f){
   // Small points of light in a fixed sky.
   unsigned int h1=(unsigned int)(x/47)*125479u+(unsigned int)(y/47)*1498969u;
   h1=(h1^(h1>>16))*0x45d9f3bu;h1^=h1>>16;
   float ax=x%47-3-(int)(h1%41),ay=y%47-3-(int)((h1>>9)%41);
   float rad=0.7f+((h1>>18)%17)*.09f;
   col=blend(col,{196,225,255},sat(rad*rad-ax*ax-ay*ay)*.65f*sat((d-1.01f)*7.f));
 }
 auto p=pixels[y][x];p[0]=min(255.f,col.x);p[1]=min(255.f,col.y);p[2]=min(255.f,col.z);p[3]=255;
 }
 });
 fwrite(pixels,1,sizeof(pixels),stdout);fflush(stdout);
 }
}
