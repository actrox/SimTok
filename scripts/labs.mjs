// 横轴是可选的采样点，第二个参数控制整条曲线。各模型均在生成阶段枚举验证。
// 问题紧跟各自的计算函数，便于同时校对单位、边界条件和正确答案。
const {abs,sin,cos,sqrt,PI,exp,log,log2,floor,ceil,min,max,round}=Math;
const deg=x=>x*PI/180;
const prod=(n,f)=>Array.from({length:n},(_,i)=>f(i)).reduce((a,b)=>a*b,1);
const sum=(n,f)=>Array.from({length:n},(_,i)=>f(i)).reduce((a,b)=>a+b,0);
const choose=(n,r)=>prod(r,i=>(n-i)/(i+1));
const models=[];
let category;
function lab(id,title,x,k,y,fn,reason,question,correct,wrong) {
  models.push({id,title,x,k,y,fn,reason,question,correct,wrong,category});
}

category="probability";
lab("birthdays","生日碰撞","人数 1 60","一年天数 300 400 365","同生日概率 %",(x,k)=>100*(1-prod(x,i=>1-i/k)),"假设每天等可能且生日相互独立。先乘出所有人生日不同的概率，再用 1 减去它。","365 天中，23 人有同生日的概率？","约 51%","约 6%");
lab("streak","至少成功一次","尝试次数 1 40","单次概率% 1 90 10","成功概率 %",(x,k)=>100*(1-(1-k/100)**x),"独立尝试全部失败的概率为 (1−p)ⁿ。次数越多，新增一次尝试的收益越低。","每次 10%，试 10 次一定成功吗？","约 65%，仍可能失败","一定成功");
lab("binomial","十次投篮","命中次数 0 10","命中率% 5 95 50","恰好命中该次数 %",(x,k)=>100*choose(10,x)*(k/100)**x*(1-k/100)**(10-x),"假设投篮独立。恰好命中 x 次的概率等于一种命中顺序的概率乘组合数 C(10,x)。","命中率 50%，最可能命中几次？","5 次","10 次");
lab("waiting","等第一封回信","天数 1 20","日回复率% 5 80 20","首次回复概率 %",(x,k)=>k*(1-k/100)**(x-1),"在尚未回复时每天都有固定概率 p 回复。第 x 天才回复需要先连续等待 x−1 天。","每天 20%，第 2 天才收到回复的概率？","16%","20%");
lab("queue","一分钟来了几人","到达人数 0 25","每分钟均值 1 12 4","泊松概率 %",(x,k)=>100*exp(-k)*prod(x,i=>k/(i+1)),"独立且以恒定速率到达时，计数服从泊松分布。相邻两项概率之比为 λ/(x+1)。","均值为 4，哪两个计数并列最可能？","3 和 4","4 和 5");
lab("dice","两枚骰子的和","点数和 2 24","每枚面数 2 12 6","出现概率 %",(x,k)=>100*max(0,k-abs(x-k-1))/(k*k),"两枚独立公平骰子共有 k² 种有序结果。把和固定下来，中央的和对应更多组合。","六面骰掷出和为 7 与 2 的概率比？","6 倍","一样");
lab("samples","抽样误差缩小多快","样本量 1 100","总体标准差 1 20 8","均值标准误",(x,k)=>k/sqrt(x),"独立同分布样本的均值方差是总体方差除以样本量。开平方后得到 σ/√n。","标准误减半需要多少样本？","原来的 4 倍","原来的 2 倍");
lab("walk","随机游走的距离","步数 0 100","每步长度 1 5 1","均方根位移",(x,k)=>k*sqrt(x),"每步独立地向左或向右且机会相等，交叉项期望为零。位移平方的均值为步数乘步长平方。","走 100 步，步长 1，均方根位移？","10","100");
lab("entropy","硬币的信息量","正面概率% 0 100","独立硬币数 1 8 1","熵 bit",(x,k)=>x===0||x===100?0:-k*(x/100*log2(x/100)+(1-x/100)*log2(1-x/100)),"二元熵为 −p log₂p − (1−p) log₂(1−p)。独立事件的熵可以相加。","最难预测正反面的概率？","50%","100%");
lab("draw","不放回抽球","抽取数量 1 20","红球数 1 15 4","抽到红球概率 %",(x,k)=>100*(1-prod(x,i=>max(0,20-k-i)/(20-i))),"袋里有 20 个球。连续抽到非红球时，剩下的非红球越来越少。用补集算至少有一个红球的概率。","4 个红球时抽几个一定有红球？","17 个","16 个");
lab("outlier","一个极端值的影响","新增数值 0 100","原有样本数 2 30 4","新均值",(x,k)=>(10*k+x)/(k+1),"原来各项都等于 10。加入 x 后，均值移动 (x−10)/(k+1)。样本越少，单个离群点影响越大。","四个 10 加入一个 60，均值是？","20","35");
lab("normal","钟形曲线的高度","位置 -20 20","标准差 1 8 4","概率密度",(x,k)=>exp(-0.5*(x/k)**2)/(k*sqrt(2*PI)),"均值为零的正态分布总面积为 1。标准差变大，曲线变宽，峰值按反比下降。密度不是点概率。","标准差翻倍，中心密度如何变？","减半","翻倍");

category="math";
lab("parabola","抛物线的最低点","横坐标 -10 10","平移量 -6 6 2","函数值",(x,k)=>(x-k)**2,"平方非负，只有 x=k 时 (x−k)² 为零。改变 k 只会水平平移图像。","(x−3)² 的顶点横坐标？","3","−3");
lab("tangent","割线逼近切线","步长百分之一 1 100","切点横坐标 -5 5 2","割线斜率",(x,k)=>((k+x/100)**2-k*k)/(x/100),"在 y=x² 上取横坐标 k 和 k+h，割线斜率为 2k+h。让 h 趋近零就得到导数。","k=2 时斜率趋向？","4","2");
lab("area","用矩形拼出积分","矩形数 1 80","幂次 1 6 2","右端点面积",(x,k)=>sum(x,i=>((i+1)/x)**k)/x,"在 [0,1] 上用等宽矩形逼近 tᵏ 下的面积。函数递增，右端点法高估，极限为 1/(k+1)。","幂次 2 时极限是？","1/3","1/2");
lab("circle","圆周上的投影","角度° 0 360","半径 1 10 4","纵坐标",(x,k)=>k*sin(deg(x)),"从正横轴逆时针量角，圆周点纵坐标为 r sin θ。半径改变振幅，周期仍是 360°。","270° 时点在何处？","最下方","最上方");
lab("triangle","斜边有多长","底边 0 30","高度 1 20 6","斜边长度",(x,k)=>sqrt(x*x+k*k),"直角三角形斜边平方等于两直角边平方和。比较底边较短和较长时，增加 1 对斜边的影响。","底边 8、高 6 时斜边？","10","14");
lab("box","围栏的最大面积","长 0 20","半周长 20 35 20","面积",(x,k)=>x*(k-x),"周长固定时，矩形面积为 x(k−x)。配方得到 k²/4−(x−k/2)²，所以正方形最大。","周长 40，最大面积？","100","200");
lab("compound","复合增长的弯曲","期数 0 40","每期增长率% 1 15 7","初始量的倍数",(x,k)=>(1+k/100)**x,"每期在上一期的结果上乘相同倍数。增长率不变，绝对增量却逐渐变大。","每期增长 10%，两期后是几倍？","1.21","1.20");
lab("logscale","对数压缩","输入 1 100","底数 2 10 2","对数值",(x,k)=>log(x)/log(k),"logₖ x 表示 k 的多少次方等于 x。输入每乘一次底数，输出只增加 1。","以 2 为底，8 变为 32 时增加？","2","4");
lab("series","无限分割的和","项数 1 40","公比% 10 95 50","部分和",(x,k)=>(1-(k/100)**x)/(1-k/100),"首项为 1，每项乘公比 r。把部分和乘 r 后相减得到 (1−rⁿ)/(1−r)。","公比 0.5 时极限？","2","无穷大");
lab("modulo","钟表上的余数","累计小时 0 72","周期 3 24 12","当前余数",(x,k)=>x%k,"整除周期的部分对应完整圈数。余数从零递增，在每个整周期回到零。","周期 12，经过 38 小时余数？","2","3");
lab("polygon","多边形逼近圆","边数 3 80","半径 1 10 1","内接面积",(x,k)=>x*k*k*sin(2*PI/x)/2,"内接正多边形可分割为 n 个等腰三角形，每个面积为 r² sin(2π/n)/2，逐渐逼近圆面积。","半径 1，边数增大时从哪侧逼近 π？","下方","上方");
lab("beats","两个周期叠加","时间刻度 0 180","频率差 1 6 2","叠加值",(x,k)=>cos(deg(12*x))+cos(deg((12+k)*x)),"两项余弦的和可写成快振荡与慢包络的乘积。频率越接近，包络变化越慢。","频率差减半，拍周期怎样变？","翻倍","减半");
lab("sigmoid","从线性到饱和","输入十分之一 -60 60","陡峭度 1 6 2","输出",(x,k)=>1/(1+exp(-k*x/10)),"逻辑函数 1/(1+e⁻ᵏᵗ) 将实数压缩到 0 与 1 之间。增大 k 会缩短中间过渡区。","输入为零时改变陡峭度，输出？","保持 0.5","逐渐接近 1");


category="physics";
lab("flight","抛射角与落点","仰角° 0 90","初速m/s 5 40 20","射程 m",(x,k)=>k*k*sin(deg(2*x))/9.81,"忽略空气阻力，出发和落地等高。水平速度乘飞行时间得到射程 v² sin(2θ)/g。","30° 与 60° 射程相比？","相等","60° 更远");
lab("fall","自由落体","时间十分之一秒 0 60","重力加速度 1 25 10","下落距离 m",(x,k)=>k*(x/10)**2/2,"从静止开始且忽略阻力，距离为 gt²/2，速度持续增加。图中假设尚未触地。","时间翻倍，距离变成？","4 倍","2 倍");
lab("spring","弹簧储能","拉伸厘米 0 50","劲度N/m 10 200 80","弹性势能 J",(x,k)=>k*(x/100)**2/2,"在线性弹性范围内，力随伸长量从零线性上升。力与位移图下三角形的面积就是 kx²/2。","伸长量减半，能量剩多少？","四分之一","一半");
lab("pendulum","单摆的节奏","摆长厘米 1 200","重力加速度 1 20 10","周期 s",(x,k)=>2*PI*sqrt(x/100/k),"小角度、无摩擦近似下周期 T=2π√(L/g)，与摆球质量无关。","摆长增至 4 倍，周期？","2 倍","4 倍");
lab("kinetic","运动的能量","速度m/s 0 40","质量kg 1 30 5","动能 J",(x,k)=>k*x*x/2,"低速经典力学中动能为 mv²/2。相同的速度增量在高速段对应更大的能量增量。","质量加倍、速度减半，动能？","原来的一半","不变");
lab("ohm","电阻与电流","电阻Ω 1 100","电压V 1 24 12","电流 A",(x,k)=>k/x,"理想恒压源接欧姆电阻时 I=U/R。只改变电阻，电流按反比变化。","12 V 接 6 Ω，电流？","2 A","72 A");
lab("power","电流产生的热功率","电流十分之一安 0 50","电阻Ω 1 30 10","功率 W",(x,k)=>k*(x/10)**2,"理想电阻的热功率为 I²R，实验控制电流，所需电压也随之变化。","同一电阻电流变 3 倍，功率？","9 倍","3 倍");
lab("cooling","热水与室温","时间分钟 0 60","时间常数分钟 2 30 12","温度 ℃",(x,k)=>20+70*exp(-x/k),"牛顿冷却模型中，降温速度与温差成正比。初温 90 ℃，环境恒定 20 ℃，温差以指数规律缩小。","一个时间常数后温差还剩？","约 37%","约 63%");
lab("light","点光源照度","距离m 1 20","光强cd 1 100 50","照度 lx",(x,k)=>k/(x*x),"光线垂直照射接收面，忽略介质吸收。球面面积随距离平方增加，照度为 I/r²。","距离变为 3 倍，照度？","九分之一","三分之一");
lab("refraction","光从空气进入介质","入射角° 0 89","折射率百分之一 100 200 150","折射角°",(x,k)=>Math.asin(sin(deg(x))*100/k)*180/PI,"入射角从法线量起。空气折射率近似为 1，由斯涅尔定律 sin θ₂=sin θ₁/n₂。","介质折射率增大，非零折射角？","变小","变大");
lab("buoyancy","浸入液体的体积","排液体积升 0 20","密度kg/m³ 600 1300 1000","浮力 N",(x,k)=>k*9.81*x/1000,"阿基米德原理表明浮力等于排开液体的重量。每升是千分之一立方米。","水中排开 2 升，浮力约？","19.62 N","1.962 N");
lab("orbit","轨道半径与公转","半径单位 1 25","中心质量单位 1 10 1","相对周期",(x,k)=>sqrt(x**3/k),"圆轨道模型下万有引力提供向心力。用半径和中心质量均为 1 时的周期作单位，T=√(r³/M)。","中心质量固定，半径变 4 倍？","周期变 8 倍","周期变 4 倍");
lab("damping","阻尼振子的包络","时间十分之一秒 0 100","衰减率百分之一 1 80 20","相对位移",(x,k)=>exp(-k*x/1000)*cos(PI*x/5),"用 e⁻ᵝᵗ cos(2πt) 表示固定振荡频率下的衰减。改变衰减率只比较包络，不改变这里设定的周期。","衰减率增大时相邻正峰的比值？","变小","变大");

category="cs";
lab("binary","二分查找最坏情况","元素数 1 128","每次比较成本 1 10 1","成本上界",(x,k)=>(floor(log2(x))+1)*k,"有序数组每轮排除约一半。按标准闭区间二分查找，最坏比较次数为 ⌊log₂n⌋+1。","127 个元素最多比较几次？","7","8");
lab("pairs","双循环数配对","元素数 1 80","每对操作数 1 8 1","总操作数",(x,k)=>x*(x-1)/2*k,"当内层从 i+1 开始，每对不同下标只访问一次。总对数为 n(n−1)/2。","10 个元素有几对？","45","90");
lab("merge","归并树的工作量","层数 0 12","单元素成本 1 5 1","归并成本",(x,k)=>x*2**x*k,"输入长度为 2ⁿ 时需要 n 层归并，每层处理全部元素一次。这里只统计元素处理成本。","长度 16 共处理多少元素次？","64","32");
lab("cache","分页的台阶","数据量KiB 1 128","页大小KiB 1 32 8","页数",(x,k)=>ceil(x/k),"数据连续且从页首开始，最后不满一页也占用一页。因此页数是向上取整的商。","页大小 8 KiB，17 KiB 需要？","3 页","2 页");
lab("queue-buffer","生产者与消费者","秒数 0 60","每秒消费量 1 15 8","积压条数",(x,k)=>max(0,(10-k)*x),"空队列每秒先收到 10 条再消费，消费量受库存限制。没有容量上限时，长期速率差决定积压。","每秒处理 8 条，30 秒积压？","60 条","240 条");
lab("parallel","加核心也有上限","核心数 1 64","串行占比% 1 90 10","加速比",(x,k)=>100/(k+(100-k)/x),"固定工作量，忽略协调成本。Amdahl 定律给出加速比 1/(s+(1−s)/n)，串行部分决定上限。","串行部分 20%，理论上限？","5 倍","20 倍");
lab("bitmap","像素的代价","正方形边长百像素 1 60","每像素字节 1 8 4","原始大小 MB",(x,k)=>(100*x)**2*k/1e6,"忽略行对齐、压缩和文件头，正方形像素数为边长平方。这里 1 MB 等于一百万字节。","边长翻倍，位图内存？","4 倍","2 倍");
lab("base","数字能表示多少状态","位数 1 8","进制 2 10 2","不同编码数",(x,k)=>k**x,"每一位有 k 个选择，允许前导零。长度 x 的不同字符串共有 kˣ 个，最大无符号值少 1。","8 位二进制有多少种状态？","256","255");
lab("slots","环形缓冲区","写入序号 0 48","槽位数 2 16 8","写入下标",(x,k)=>x%k,"从零开始，使用 index=i mod capacity 实现回绕。示例采用覆盖策略，旧数据会被替换。","容量 8，序号 17 落在哪？","下标 1","下标 2");
lab("resize","动态数组扩容","写入元素数 1 100","扩容倍数 2 4 2","预留容量",(x,k)=>{let n=1;while(n<x)n*=k;return n},"初始容量 1，只有放不下下一个元素时才按倍数扩容。空闲空间换来更少的重新分配。","翻倍扩容，第 17 个元素写入后容量？","32","18");
lab("rle","游程编码会变大吗","平均连续长度 1 40","每段头部字节 1 4 1","压缩后占比 %",(x,k)=>100*(1+k)/x,"原始符号每个 1 字节，每段存 1 字节符号和 k 字节长度。连续段过短时，头部开销会超过节省量。","头部 1 字节，连续长度 2 时？","大小不变","减半");
lab("sampling","采样与混叠","信号频率Hz 0 60","采样率Hz 8 60 20","折叠频率 Hz",(x,k)=>abs(x-k*round(x/k)),"均匀采样实余弦时，相差采样率整数倍的频率可产生相同样本。取到最近整数倍的距离得到基带频率。","20 Hz 采样 17 Hz 余弦，看起来像？","3 Hz","7 Hz");


// 生成自包含 HTML，不依赖网络或在运行时编译数学表达式。
function slider(spec) {
  const [label,lo,hi,start]=spec.split(" ");
  return {label,min:+lo,max:+hi,start:start?+start:round((+lo + +hi)/2)};
}
function stage(m) {
  const a=slider(m.x), b=slider(m.k);
  for(let k=b.min;k<=b.max;k++) for(let x=a.min;x<=a.max;x++)
    if(!Number.isFinite(m.fn(x,k))) throw Error(m.id+" 数值越界");
  const accent={math:"#65d8ff",physics:"#c4a5ff",cs:"#71efbe",probability:"#ffca70"}[m.category];
  const control=(id,q)=>`<label>${q.label}<output id="${id}v"></output>
    <input type="range" id="${id}" min="${q.min}" max="${q.max}" value="${q.start}"></label>`;
  return `<!doctype html><html lang="zh"><head><meta charset="utf-8">
  <style>*{box-sizing:border-box}body{--c:${accent};margin:0;padding:12px;color:#ecf4ff;background:#101928;font:14px system-ui}
  header,label{display:flex;align-items:center;flex-wrap:wrap;gap:3px;justify-content:space-between}
  strong,output{color:var(--c);font-variant-numeric:tabular-nums}strong{font-size:21px}
  button{background:#23334c;color:white;border:0;padding:8px 14px;border-radius:18px}
  canvas{display:block;width:100%;height:clamp(86px,calc(100vh - 176px),360px);touch-action:none}
  input{width:100%;margin:0;height:28px;accent-color:var(--c)}label{margin-top:6px}
  </style></head><body><header><div>${m.y} <strong id="result"></strong></div><button id="run">播放</button></header>
  <canvas aria-label="${a.label}与${m.y}的关系"></canvas>${control("x",a)}${control("k",b)}
  <script>
  const {abs,sin,cos,sqrt,PI,exp,log,log2,floor,ceil,min,max,round}=Math;
  const deg=${deg},prod=${prod},sum=${sum},choose=${choose},model=${m.fn};
  const $=id=>document.getElementById(id), x=$("x"), k=$("k"), run=$("run");
  const c=document.querySelector("canvas"), g=c.getContext("2d"), lo=+x.min,hi=+x.max;
  const send=(type,data={})=>parent.postMessage({source:"simtok-card",type,...data},"*");
  const fmt=v=>String(+v.toPrecision(5));
  let timer;
  function stop(){clearInterval(timer);timer=null;run.textContent="播放"}
  function draw(){
    const w=c.clientWidth,h=c.clientHeight,r=min(2,devicePixelRatio||1);
    c.width=w*r;c.height=h*r;g.scale(r,r);
    const t=+x.value,p=+k.value,values=Array.from({length:hi-lo+1},(_,i)=>model(lo+i,p));
    const low=min(0,...values),high=max(0,...values), span=high-low||1;
    const X=u=>52+(w-68)*(u-lo)/(hi-lo), Y=v=>12+(h-34)*(high-v)/span;
    g.font="11px system-ui";g.fillStyle="#a3bbd9";g.textAlign="right";
    for(let j=0;j<=3;j++){
      const v=high-span*j/3;
      g.fillText(String(+v.toPrecision(3)),48,Y(v)+4,46);
      g.fillStyle="#2b3b53";g.fillRect(52,Y(v),w-68,1);g.fillStyle="#a3bbd9";
    }
    g.textAlign="center";for(const u of [lo,hi]) g.fillText(u,X(u),h-4);
    g.strokeStyle="${accent}";g.lineWidth=2;g.beginPath();
    values.forEach((v,i)=>{
      const u=X(i+lo);
      if(values.length<=34){g.moveTo(u,Y(0));g.lineTo(u,Y(v));}
      else g.lineTo(u,Y(v));
    });g.stroke();
    const v=values[t-lo];g.fillStyle="#ffffff55";g.fillRect(X(t),10,1,h-30);
    g.fillStyle="#fff";g.beginPath();g.arc(X(t),Y(v),5,0,2*PI);g.fill();
    $("xv").textContent=t;$("kv").textContent=p;$("result").textContent=fmt(v);
    send("readout",{items:[{label:"${a.label}",value:String(t)},{label:"${m.y}",value:fmt(v)}]});
  }
  x.oninput=k.oninput=()=>{stop();draw()};
  function scrub(e){stop();x.value=round(lo+(hi-lo)*(e.offsetX-52)/(c.clientWidth-68));draw()}
  c.onpointerdown=e=>{c.setPointerCapture(e.pointerId);scrub(e)};
  c.onpointermove=e=>{if(c.hasPointerCapture(e.pointerId))scrub(e)};
  run.onclick=()=>{if(timer)return stop();x.value=lo;draw();run.textContent="暂停";
    timer=setInterval(()=>{x.value=+x.value+1;draw();if(+x.value===hi)stop()},max(30,3500/(hi-lo)))};
  onmessage=({data:d})=>{if(d?.source!=="simtok-host")return;
    if(d.type==="pause"&&d.paused)stop();
    if(d.type==="reset"){stop();x.value=x.defaultValue;k.value=k.defaultValue;draw()}};
  onresize=draw;send("ready");draw();
  </script></body></html>`;
}
if(models.length!==50) throw Error("精选实验数量应为 50");
export const labs=models.map((m,i)=>{
  const a=slider(m.x),b=slider(m.k),answerIndex=(i*7%11)%2;
  const prompt="调节"+b.label+"，再拖动图上的白点，观察"+m.y+"如何随"+a.label+"变化。";
  return {id:"simtok."+m.id,title:m.title,subtitle:m.question,category:m.category,
    tags:[m.id,"精选实验"],difficulty:2,estimatedMinutes:2,prompt,html:stage(m),
    prediction:{question:m.question,options:answerIndex?[m.wrong,m.correct]:[m.correct,m.wrong],answerIndex},
    explanation:{headline:m.title,body:m.reason,takeaway:m.question+" "+m.correct,
      tryThis:"把"+b.label+"从 "+b.min+" 调至 "+b.max+"，比较相同横坐标下的读数。",
      sources:[{title:"计算模型与假设见本卡说明 · 可导出查看 model 函数"}]}};
});
