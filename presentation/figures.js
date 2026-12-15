// All road segments come from the selected edges. BFS only supplies component colors.
const green = "#006857";
const rust = "#b3431c";
const ink = "#102e33";
const palette = [green, rust, "#4f55a2", "#aa326b", "#28759d", "#956411", "#765293"];
const nine = experiments.nine;
const route = [1, 2, 3, 7, 8, 9, 6, 4, 5];
const sizes = [...new Set(benchmark.map(run => run.size))];

function svg(label, width, height, drawing, style = "diagram") {
  return `<svg class="${style}" role="img" aria-label="${label}" viewBox="0 0 ${width} ${height}">${drawing}</svg>`;
}

function segment([x, y], [u, v], color, width, extra = "") {
  return `<line x1="${x}" y1="${y}" x2="${u}" y2="${v}" stroke="${color}" stroke-width="${width}" stroke-linecap="round" ${extra}/>`;
}

function circle([x,y], radius, fill, stroke = "none", width = 0) {
  return `<circle cx="${x}" cy="${y}" r="${radius}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`;
}

function label(x, y, content, size = 22, color = ink, anchor = "middle", weight = 600) {
  return `<text x="${x}" y="${y}" fill="${color}" font-size="${size}" text-anchor="${anchor}" font-weight="${weight}" dominant-baseline="central">${content}</text>`;
}

function triangle(x, y, angle, color, length = 17) {
  return `<path transform="translate(${x} ${y}) rotate(${angle})" fill="${color}" d="M${length/2},0 L${-length/2},${length*.48} L${-length/2},${-length*.48} Z"/>`;
}

function cycleEdges(order) {
  return order.map((city,i) => [city,order[(i+1) % order.length]]);
}

// Keep equal horizontal and vertical units, even for narrow TSPLIB instances.
function project(points, width, height, padding) {
  const xs = points.map(p => p[0]), ys = points.map(p => p[1]);
  const left = Math.min(...xs), right = Math.max(...xs);
  const bottom = Math.min(...ys), top = Math.max(...ys);
  const scale = Math.min((width-2*padding)/(right-left), (height-2*padding)/(top-bottom));
  return points.map(([x,y]) => [
    width/2 + (x-(left+right)/2)*scale,
    height/2 - (y-(bottom+top)/2)*scale
  ]);
}

function roadMap(data, step, description, mode = "") {
  const n = data.points.length;
  const numbered = n === 9;
  const width = 720, height = 354;
  const points = project(data.points, width, height, numbered ? 36 : 15);
  const color = city => palette[step.groups.findIndex(group => group.includes(city))];
  let drawing = "";
  if (mode === "choices") {
    for (let i = 0; i < n; i++) {
      for (let j = i+1; j < n; j++) {
        drawing += segment(points[i], points[j], i === 0 ? green : "#bccac5", i === 0 ? 3 : 1.6);
      }
    }
  }
  const edges = mode === "arrows" ? cycleEdges(route) : step.edges;
  for (const [a,b] of edges) {
    const [x,y] = points[a-1], [u,v] = points[b-1];
    const bridge = mode === "crossings" && (a<=5) !== (b<=5);
    drawing += segment([x,y],[u,v],bridge ? rust : color(a),numbered ? 5 : 3.5);
    if (mode === "arrows") {
      drawing += triangle((x+u)/2, (y+v)/2, Math.atan2(v-y,u-x)*180/Math.PI, green, 21);
    }
  }
  points.forEach(([x,y],i) => {
    const accent = color(i+1);
    if (numbered) {
      const start = i === 0 && (mode === "choices" || mode === "arrows");
      drawing += circle([x,y],21,start ? ink : "#fffdf7",start ? ink : accent,3.5);
      drawing += label(x,y,i+1,22,start ? "#ffffff" : ink);
    } else {
      drawing += circle([x,y],n>60 ? 3.4 : n>30 ? 4.8 : 6.5,accent,"#fff",1.45);
    }
  });
  return svg(description, width, height, drawing, "plot");
}

function coverArt() {
  const points = nine.points.map(([x,y]) => [41*x+13, 457-41*y-11*x]);
  let drawing = "";
  for (let i=0; i<points.length; i++) {
    for (let j=i+1; j<points.length; j++) {
      drawing += segment(points[i],points[j],"#325155",1.35);
    }
  }
  for (const [a,b] of cycleEdges(route)) {
    drawing += segment(points[a-1],points[b-1],(a<=5)!==(b<=5) ? "#ffab77" : "#a8edce",5);
  }
  points.forEach(([x,y],i) => {
    drawing += circle([x,y],22,"#102e33","#b9f3d9",3);
    drawing += label(x,y,i+1,21,"#f6fff8");
  });
  return svg("The optimal nine-city tour with two roads crossing between the groups",680,430,drawing,"art");
}

function snapshot(data, index, heading, caption, mode = "") {
  const step = data.steps[index];
  const cost = step.cost.toFixed(Number.isInteger(step.cost) ? 0 : 2);
  return `<figure><div class="state"><h3>${heading}</h3><b>${cost}</b></div>
    ${roadMap(data, step, heading + ", cost " + cost + ", " + step.groups.length + " connected components", mode)}
    <figcaption>${caption}</figcaption></figure>`;
}

function orderDiagram() {
  const positions = [[315,50],[526,287],[104,287]];
  let drawing = "";
  for (const [i,j] of [[0,1],[1,2],[2,0]]) {
    const [x,y] = positions[i], [u,v] = positions[j];
    const color = j===0 ? rust : green;
    drawing += segment([x,y],[u,v],color,5);
    drawing += triangle((x+u)/2,(y+v)/2,Math.atan2(v-y,u-x)*180/Math.PI,color,24);
  }
  positions.forEach(([x,y],i) => {
    drawing += circle([x,y],31,"#faf9f4",ink,3);
    drawing += label(x,y,i+2,29);
  });
  drawing += label(482,145,"+1",27,green);
  drawing += label(315,329,"+1",27,green);
  drawing += label(125,145,"+1",27,rust);
  return svg("A forbidden subtour through cities 2, 3 and 4. Each step requires a higher position.",630,365,drawing);
}

function fractionDiagram() {
  let drawing = "";
  for (const [offset,weights,title] of [[0,[1,0],"Integer tour"],[355,[8/9,1/9],"LP solution"]]) {
    drawing += label(offset+170,28,title,23);
    const start = [offset+42,173];
    const ends = [[offset+288,100],[offset+288,246]];
    ends.forEach(([x,y],i) => {
      const color = weights[i] ? green : "#a3b3af";
      drawing += segment(start,[x,y],color,2+6*weights[i],weights[i] ? "" : 'stroke-dasharray="7 7"');
      drawing += triangle(x-52,y+(i===0 ? 15 : -15),i===0 ? -17 : 17,color,19);
      drawing += label(offset+151,i===0 ? 108 : 237,offset ? ["8/9","1/9"][i] : weights[i],25,color);
      drawing += circle([x,y],26,"#faf9f4",color,3)+label(x,y,i+3,24);
    });
    drawing += circle(start,26,ink)+label(start[0],start[1],2,24,"white");
    drawing += label(offset+170,324,offset ? "8/9 + 1/9 = 1" : "1 + 0 = 1",24,green);
  }
  return svg("City 2 sends one unit to city 3 in the tour. Its LP solution sends eight ninths to 3 and one ninth to 4.",710,360,drawing);
}

function runsFor(size, method) {
  return benchmark.filter(row => row.size===size && row.method===method);
}

function medianSeconds(size, method) {
  const times = runsFor(size, method).map(row => row.seconds).sort((a,b) => a-b);
  return times[1];
}

function runtimePlot() {
  const x = n => 94+(n-10)*7.3;
  const y = seconds => 297-(Math.log10(seconds)+2)*53;
  let drawing = label(15,16,"Seconds · log scale",17,ink,"start");
  for (const tick of [.01,.1,1,10,100,600]) {
    drawing += label(72,y(tick),tick,17,ink,"end",500);
    drawing += segment([86,y(tick)],[780,y(tick)],tick===600 ? rust : "#c7d3cc",1.2,tick===600 ? 'stroke-dasharray="6 5"' : "");
  }
  for (const size of sizes) drawing += label(x(size),338,size,18);
  drawing += label(426,370,"Number of cities",18);
  for (const [method,color] of [["SEC",green],["MTZ",rust]]) {
    const series = sizes.map(n => [x(n),y(medianSeconds(n,method))]);
    drawing += `<polyline points="${series.map(p=>p.join(",")).join(" ")}" fill="none" stroke="${color}" stroke-width="4" stroke-linejoin="round"/>`;
    for (const size of sizes) {
      // Overlapping points are possible when multiple seeds hit the same limit.
      for (const run of runsFor(size,method)) {
        drawing += circle([x(size),y(run.seconds)],4.5,"#faf9f4",color,2.3);
      }
    }
    for (const [a,b] of series) {
      drawing += method==="SEC" ? circle([a,b],7,color,"white",1.5) :
        `<rect x="${a-7}" y="${b-7}" width="14" height="14" fill="${color}" stroke="white" transform="rotate(45 ${a} ${b})"/>`;
    }
  }
  return svg("Median runtime in seconds against city count, logarithmic time axis. SEC is faster at every tested size.",815,391,drawing,"chart");
}