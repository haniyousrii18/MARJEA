import matplotlib; matplotlib.use('Agg')
import matplotlib.pyplot as plt, matplotlib.dates as md
from matplotlib.patches import Patch
from datetime import date, timedelta
plt.rcParams.update({'font.family':'Times New Roman','font.size':7.5})
S=date(2026,11,30)   # status date
rows=[('1','Idea and proposal',date(2026,9,6),date(2026,10,21)),
('2','Requirements and analysis',date(2026,10,15),date(2026,10,28)),
('3','System design and diagrams',date(2026,10,18),date(2026,12,23)),
('4','Implementation',date(2026,10,15),date(2027,4,1)),
('5','Integration',date(2026,12,24),date(2027,3,17)),
('6','Testing and evaluation',date(2026,10,18),date(2027,5,1)),
('7a','Book: Chapters 1\u20134',date(2026,10,15),date(2027,1,15)),
('7b','Book: Chapters 5\u20137, final submission',date(2027,2,3),date(2027,5,17))]
TEAL='#1d6f82'
fig,ax=plt.subplots(figsize=(6.02,3.2),dpi=600)
n=len(rows)
x0,x1=date(2026,9,1),date(2027,7,1)
# month bands
m=x0
while m<x1:
    nx=date(m.year+(m.month==12),m.month%12+1,1)
    if (m.month%2)==0: ax.axvspan(m,nx,color='#f3f5f6',zorder=0,lw=0)
    ax.axvline(m,color='#d5dadd',lw=.4,zorder=1)
    m=nx
for i,(k,name,a,b) in enumerate(rows):
    y=n-1-i
    dur=(b-a).days+1
    ax.barh(y,(b-a).days,left=md.date2num(a),height=.52,color='white',edgecolor='#222',hatch='////',lw=.6,zorder=3)
    if a<S:
        e=min(b,S)
        ax.barh(y,(e-a).days,left=md.date2num(a),height=.52,color=TEAL,edgecolor='#222',lw=.6,zorder=4)
    pct=round(100*max(0,(min(b,S)-a).days)/ (b-a).days)
    f=lambda d:f'{d.day} {d.strftime("%b")}'
    lab=f'{f(a)} \u2013 {f(b)} \u00b7 {round(dur/7)} wk'
    xl=md.date2num(b)+3
    ax.text(xl,y,lab,va='center',ha='left',fontsize=6.6,color='#222',zorder=7,bbox=dict(fc='white',ec='none',pad=0.8))
ax.axvline(S,color='#b3261e',lw=.9,ls='--',zorder=6)
ax.text(S,n-.3,'Status date: 30 Nov 2026',ha='center',va='bottom',fontsize=6.3,color='#b3261e',bbox=dict(fc='white',ec='none',pad=1.5),zorder=7)
ax.set_yticks(range(n)); ax.set_yticklabels([f'{k}  {nm}' for k,nm,_,_ in rows][::-1])
ax.set_ylim(-.6,n+.25); ax.set_xlim(x0,x1)
ax.xaxis.set_major_locator(md.MonthLocator()); ax.xaxis.set_major_formatter(md.DateFormatter('%b\n%Y'))
ax.tick_params(axis='x',length=2,labelsize=6.5); ax.tick_params(axis='y',length=0,labelsize=7)
for s in ('top','right'): ax.spines[s].set_visible(False)
ax.xaxis.set_label_position('bottom')
ax.legend(handles=[Patch(fc=TEAL,ec='#222',lw=.6,label='Completed by 30 November 2026'),
  Patch(fc='white',ec='#222',hatch='////',lw=.6,label='Planned'),
  plt.Line2D([],[],color='#b3261e',ls='--',lw=.9,label='Status date')],
  loc='upper center',bbox_to_anchor=(.5,-.14),ncol=3,frameon=False,fontsize=6.8,handlelength=1.6)
fig.tight_layout()
out=__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)),'fig-3-1-gantt-chart.png')
fig.savefig(out,dpi=600,facecolor='white',bbox_inches='tight',pad_inches=0.03)
for k,nm,a,b in rows: print(k,a,b,(b-a).days+1,round(100*max(0,(min(b,S)-a).days)/(b-a).days))
