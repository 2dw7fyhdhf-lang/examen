// para axel symmer: comparar ocho horarios para surfear en pichilemu.
// fuentes: open-meteo marine para olas y forecast para viento.
// las preferencias y las escalas son de prueba.

// parte 1: configuración y conexión

let simulada = false;
let fallaolas = false;
let fallaviento = false;
let simularviejo = false;

let alturaminima = 1;
let alturamaxima = 2;
let periodominimo = 10;
let vientomaximo = 15;
let direccionpreferida = 250;
let tolerancia = 30;

let escalaolas = 4;
let escalaviento = 40;

let alturas = [1.2, 1.4, 1.6, 1.8, 2.3, 1.7, 1.5, 1.3];
let velocidades = [22, 18, 12, 10, 11, 14, 20, 24];

let olas = [];
let viento = [];
let resultados = [];
let inicio;
let estadoolas;
let estadoviento;
let mensaje;

let direccionolas =
  "https://marine-api.open-meteo.com/v1/marine" +
  "?latitude=-34.39&longitude=-72.05" +
  "&hourly=wave_height,wave_period" +
  "&timeformat=unixtime&forecast_days=2";

let direccionviento =
  "https://api.open-meteo.com/v1/forecast" +
  "?latitude=-34.39&longitude=-72.00" +
  "&hourly=wind_speed_10m,wind_direction_10m" +
  "&wind_speed_unit=kmh&timeformat=unixtime&forecast_days=2";

function setup() {
  createCanvas(960, 760);
  textFont("sans-serif");
  frameRate(2);

  if (!simulada) {
    cargarFuente("olas", direccionolas, 60);
    cargarFuente("viento", direccionviento, 60);
  }
}

function keyPressed() {
  if (simulada) {
    if (key === "1") fallaolas = !fallaolas;
    if (key === "2") fallaviento = !fallaviento;
    if (key === "3") simularviejo = !simularviejo;
  }
}

// parte 2: lectura y calibración

function numerovalido(valor) {
  return typeof valor === "number" &&
    isFinite(valor) && valor >= 0;
}

function dato(nombre, campo, momento) {
  let respuesta = datosDe(nombre);

  if (!respuesta || !respuesta.hourly) return null;

  let datos = respuesta.hourly;

  if (!datos.time || !datos[campo]) return null;

  for (let i = 0; i < datos.time.length; i++) {
    if (datos.time[i] === momento) {
      let valor = datos[campo][i];

      if (numerovalido(valor)) return valor;
      return null;
    }
  }

  return null;
}

function leerolas(momento, paso) {
  let altura;
  let periodo;

  if (simulada) {
    if (fallaolas) return null;
    altura = alturas[paso];
    periodo = 11;
  } else {
    altura = dato("olas", "wave_height", momento);
    periodo = dato("olas", "wave_period", momento);
  }

  if (!numerovalido(altura) || !numerovalido(periodo)) {
    return null;
  }

  let nivel = map(altura, 0, escalaolas, 0, 1);

  return {
    altura: altura,
    periodo: periodo,
    nivel: constrain(nivel, 0, 1)
  };
}

function leerviento(momento, paso) {
  let velocidad;
  let direccion;

  if (simulada) {
    if (fallaviento) return null;
    velocidad = velocidades[paso];
    direccion = 250;
  } else {
    velocidad = dato("viento", "wind_speed_10m", momento);
    direccion = dato("viento", "wind_direction_10m", momento);
  }

  if (!numerovalido(velocidad) ||
      !numerovalido(direccion) || direccion > 360) {
    return null;
  }

  let nivel = map(velocidad, 0, escalaviento, 0, 1);

  return {
    velocidad: velocidad,
    direccion: direccion,
    nivel: constrain(nivel, 0, 1)
  };
}

function estado(nombre, lecturas) {
  let cantidad = 0;

  for (let i = 0; i < lecturas.length; i++) {
    if (lecturas[i] !== null) cantidad++;
  }

  if (cantidad === 0) {
    if (!simulada &&
        segundosSinDatos(nombre) === Infinity &&
        millis() < 20000) {
      return "esperando";
    }
    return "sin datos";
  }

  if (simulada) {
    if (simularviejo) return "dato viejo";
  } else {
    if (segundosSinDatos(nombre) > 90 * 60) {
      return "dato viejo";
    }
  }

  if (cantidad < 8) return "datos incompletos";
  if (simulada) return "simulada";

  return "al día";
}

// parte 3: comparación de condiciones

function evaluar(ola, aire) {
  if (ola === null || aire === null) return "sin datos";

  let motivos = "";

  if (ola.altura < alturaminima || ola.altura > alturamaxima) {
    motivos += "altura\n";
  }

  if (ola.periodo < periodominimo) {
    motivos += "período\n";
  }

  if (aire.velocidad > vientomaximo) {
    motivos += "velocidad\n";
  }

  let diferencia = abs(aire.direccion - direccionpreferida);

  // cerca del norte, 350° y 10° están separados por 20°.
  if (diferencia > 180) diferencia = 360 - diferencia;

  if (diferencia > tolerancia) {
    motivos += "dirección\n";
  }

  if (motivos === "") return "coincide";

  return motivos;
}

function actualizar() {
  inicio = ceil(Date.now() / 3600000) * 3600;

  for (let i = 0; i < 8; i++) {
    let momento = inicio + i * 3600;
    olas[i] = leerolas(momento, i);
    viento[i] = leerviento(momento, i);
    resultados[i] = evaluar(olas[i], viento[i]);
  }

  estadoolas = estado("olas", olas);
  estadoviento = estado("viento", viento);

  mensaje = "sin coincidencias con los criterios de prueba";

  for (let i = 0; i < 8; i++) {
    if (resultados[i] === "coincide") {
      mensaje = fecha(inicio + i * 3600) +
        " · primera coincidencia de prueba";
      break;
    }
  }

  let faltan = false;
  let viejos = estadoolas === "dato viejo" ||
    estadoviento === "dato viejo";

  for (let i = 0; i < 8; i++) {
    if (resultados[i] === "sin datos") {
      faltan = true;
    } else if (viejos) {
      resultados[i] = "dato viejo";
    }
  }

  if (viejos) mensaje = "datos viejos: actualiza antes de comparar";

  if (faltan) {
    mensaje = "faltan datos para comparar los ocho horarios";
  }

  if (estadoolas === "esperando" || estadoviento === "esperando") {
    mensaje = "cargando pronóstico";
  }
}

// parte 4: pantalla y tabla

function fecha(momento) {
  let dia = new Date(momento * 1000);

  return dia.toLocaleString("es-CL", {
    timeZone: "America/Santiago",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  });
}

function celda(x, y, ancho, alto, contenido, fondo) {
  stroke(255);
  strokeWeight(1);
  fill(fondo);
  rect(x, y, ancho, alto);

  noStroke();
  fill(30);
  textAlign(CENTER, CENTER);
  textSize(12);
  textLeading(15);
  text(contenido, x, y, ancho, alto);
}

function flecha(x, y, direccion) {
  push();
  translate(x, y);
  rotate(radians(direccion));
  stroke(30);
  strokeWeight(2);
  line(0, 8, 0, -8);
  line(0, -8, -4, -2);
  line(0, -8, 4, -2);
  pop();
}

function columna(x, paso) {
  let ola = olas[paso];
  let aire = viento[paso];
  let resultado = resultados[paso];

  celda(x, 210, 86, 56,
    fecha(inicio + paso * 3600), "#dddddd");

  if (ola !== null) {
    let tono = lerpColor(
      color("#e8f6f7"), color("#76c8cf"), ola.nivel
    );

    celda(x, 266, 86, 44, nf(ola.altura, 1, 1), tono);
    celda(x, 310, 86, 44, nf(ola.periodo, 1, 1), "#edf4f5");
  } else {
    celda(x, 266, 86, 44, "sin datos", "#eeeeee");
    celda(x, 310, 86, 44, "sin datos", "#eeeeee");
  }

  if (aire !== null) {
    let tono = lerpColor(
      color("#fff6c7"), color("#eeaa76"), aire.nivel
    );

    celda(x, 354, 86, 44, nf(aire.velocidad, 1, 1), tono);
    celda(x, 398, 86, 54, "", "#f5f5f5");
    flecha(x + 43, 415, aire.direccion);

    noStroke();
    fill(30);
    textAlign(CENTER, CENTER);
    textSize(11);
    text(round(aire.direccion) + "°", x + 43, 439);
  } else {
    celda(x, 354, 86, 44, "sin datos", "#eeeeee");
    celda(x, 398, 86, 54, "sin datos", "#eeeeee");
  }

  let titulo = "fuera";
  let fondo = "#eee5df";

  if (resultado === "coincide") {
    titulo = "coincide";
    fondo = "#cce5c5";
  }

  if (resultado === "sin datos" || resultado === "dato viejo") {
    titulo = resultado;
    fondo = "#e4e4e4";
  }

  celda(x, 452, 86, 44, titulo, fondo);

  if (resultado === "coincide") {
    resultado = "cumple los\ncriterios";
  }

  celda(x, 496, 86, 84, resultado, "#f5f5f5");
}

function pantalla() {
  background(255);
  noStroke();
  fill("#282828");
  rect(0, 0, width, 65);

  fill(255);
  textAlign(LEFT, CENTER);
  textSize(27);
  text("pichilemu · pronóstico de surf", 35, 33);

  fill(30);
  textSize(13);
  text("axel symmer · preferencias de prueba por confirmar", 35, 89);
  text("olas: " + estadoolas + " · viento: " + estadoviento, 35, 112);

  fill("#edf0ed");
  rect(35, 135, 890, 48);
  fill(30);
  textSize(20);
  text(mensaje, 49, 159);

  celda(35, 210, 175, 56, "fecha / hora de chile", "#dddddd");
  celda(35, 266, 175, 44, "altura de olas · m", "#e8f6f7");
  celda(35, 310, 175, 44, "período · s", "#edf4f5");
  celda(35, 354, 175, 44, "viento · km/h", "#fff6c7");
  celda(35, 398, 175, 54, "origen del viento · °", "#f5f5f5");
  celda(35, 452, 175, 44, "cruce de condiciones", "#e8e8e8");
  celda(35, 496, 175, 84, "motivos de descarte", "#f5f5f5");

  for (let i = 0; i < 8; i++) {
    columna(210 + i * 86, i);
  }

  noStroke();
  fill(60);
  textAlign(LEFT, CENTER);
  textSize(12);

  text("criterios de prueba · olas " + alturaminima + "–" +
    alturamaxima + " m · período ≥ " + periodominimo +
    " s · viento ≤ " + vientomaximo + " km/h", 35, 610);

  text("origen preferido: " + direccionpreferida +
    "° · tolerancia: " + tolerancia + "°", 35, 634);

  text("color: intensidad · olas 0–" + escalaolas +
    " m · viento 0–" + escalaviento +
    " km/h · verde: coincide", 35, 658);

  text("datos modelados · open-meteo marine / forecast · escalas de prueba",
    35, 682);

  text("flechas: origen del viento · evaluar las condiciones reales de la playa",
    35, 706);

  if (simulada) {
    text("simulación · tecla 1: olas · tecla 2: viento · tecla 3: dato viejo",
      35, 734);
  } else {
    text("consulta cada 60 min · dato viejo tras 90 min sin respuesta buena",
      35, 734);
  }
}

function draw() {
  actualizar();
  pantalla();
}