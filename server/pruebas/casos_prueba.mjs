// casos_prueba.mjs -> corre los 52 casos de caja negra del informe (CP-01 a CP-52)
// contra la API levantada en local, y deja el resultado de cada uno en resultados.json.
//
// Ojo: crea usuarios, adultos mayores, remedios, etc. Por eso SOLO corre contra una
// API local apuntando a una BD de prueba, nunca contra producción.
//
// Cómo lo corro (desde server/, cada cosa en su terminal):
//   1) una BD Postgres de prueba en memoria (PGlite):
//        npx -y -p @electric-sql/pglite -p @electric-sql/pglite-socket pglite-server --port 5433 --max-connections 20
//   2) las tablas y el backend, con estas variables:
//        DATABASE_URL="postgresql://postgres:postgres@127.0.0.1:5433/postgres?sslmode=disable&pgbouncer=true&connection_limit=1"
//        DIRECT_URL=(la misma)   JWT_SECRET=prueba_local   PORT=4000
//        pnpm prisma db push --skip-generate   y después   node src/server.js
//   3) con la misma DATABASE_URL: pnpm pruebas
// (el pgbouncer=true es porque PGlite comparte una sola sesión y si no Prisma choca
// con sus prepared statements)
//
// Los casos que dependen de la pantalla (CP-01, 05, 26, 27, 29, 35, 39, 42, 43 y 48)
// acá se prueban por la API; la parte visual la revisé aparte en el navegador.

import crypto from 'node:crypto';
import { writeFileSync } from 'node:fs';

const BASE = process.env.API_URL || 'http://localhost:4000/api';
// tiene que ser el mismo JWT_SECRET con que se levantó el server (lo uso en CP-18
// para fabricar un token vencido pero bien firmado)
const SECRETO = process.env.JWT_SECRET || 'prueba_local';
const resultados = {};

// candado: si no es una api local, ni empiezo
if (!/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?\//.test(BASE)) {
  console.error(`Esto crea datos de prueba; solo corre contra una API local (me pasaron ${BASE}).`);
  process.exit(1);
}

async function api(metodo, ruta, { token, body, crudo } = {}) {
  const r = await fetch(BASE + ruta, {
    method: metodo,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: crudo ?? (body ? JSON.stringify(body) : undefined),
  });
  let data = null;
  try { data = await r.json(); } catch {}
  return { s: r.status, d: data };
}

function caso(id, ok, obtenido) {
  resultados[id] = { ok: !!ok, obtenido };
  console.log(`${ok ? 'OK   ' : 'FALLA'} ${id}  ${obtenido}`);
}

// el mensaje de error que devolvió la api (o el detalle de Zod si vino)
const msg = (r) => r.d?.detalles?.map((x) => x.mensaje).join(' / ') || r.d?.error || '';
// sufijo para que los nombres de usuario no choquen si corro el script dos veces
const suf = Date.now().toString(36).slice(-4);
const u = (n) => `${n}${suf}`;
const login = async (nombreUsuario, password) =>
  api('POST', '/auth/login', { body: { nombreUsuario, password } });

// arma un JWT a mano con el secreto del server (para el token vencido de CP-18)
function jwt(payload) {
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const cab = b64({ alg: 'HS256', typ: 'JWT' });
  const cuerpo = b64(payload);
  const firma = crypto.createHmac('sha256', SECRETO).update(`${cab}.${cuerpo}`).digest('base64url');
  return `${cab}.${cuerpo}.${firma}`;
}

// antes de nada, que el server esté arriba
try {
  await fetch(BASE + '/health');
} catch {
  console.error(`No hay API en ${BASE}. Levanta el backend primero (ver arriba).`);
  process.exit(1);
}

/* --- preparación: familia A (con todo) y familia B (para aislamiento) --- */
// CP-09 registro válido
let r = await api('POST', '/auth/registro', { body: { nombre: 'Sergio Familiar', nombreUsuario: u('fam'), password: 'clave123', rol: 'FAMILIAR' } });
let l = await login(u('fam'), 'clave123');
caso('CP-09', r.s === 201 && l.s === 200 && l.d.token, `Registro ${r.s}; luego inicia sesión (${l.s}).`);
let fam = l.d;

// CP-01 login válido + perfil con el rol
const perfil = await api('GET', '/auth/perfil', { token: fam.token });
caso('CP-01', l.s === 200 && fam.token && fam.usuario.rol === 'FAMILIAR' && perfil.s === 200,
  `200 con token y rol ${fam.usuario.rol}; el perfil responde ${perfil.s}.`);

// CP-02 login inválido: mismo 401 exista o no el usuario
const malo = await login(u('fam'), 'otraclave');
const noExiste = await login(u('nadie'), 'otraclave');
caso('CP-02', malo.s === 401 && noExiste.s === 401 && msg(malo) === msg(noExiste),
  `401 «${msg(malo)}», el mismo mensaje si el usuario no existe.`);

// CP-31 crear perfil del adulto mayor
r = await api('POST', '/vinculacion/paciente', { token: fam.token, body: { nombre: 'Luis Prueba', fechaNacimiento: '1943-05-10' } });
const C1 = r.d?.codigo;
caso('CP-31', r.s === 201 && /^CM-[A-Z0-9]{5}$/.test(C1 || '') && r.d.token,
  `201; código ${C1} y token nuevo con el vínculo.`);
fam.token = r.d.token;
const idAM = r.d.adultoMayor.id;

// cuidadora: registro y unión
await api('POST', '/auth/registro', { body: { nombre: 'Carla Cuidadora', nombreUsuario: u('cui'), password: 'clave123', rol: 'CUIDADOR' } });
let cui = (await login(u('cui'), 'clave123')).d;

// CP-44 cuidador sin vincular intenta crear el adulto mayor
r = await api('POST', '/vinculacion/paciente', { token: cui.token, body: { nombre: 'Otro' } });
caso('CP-44', r.s === 403, `${r.s} «${msg(r)}».`);

// CP-33 código inexistente
r = await api('POST', '/vinculacion/unir', { token: cui.token, body: { codigo: 'CM-ZZZZZ' } });
caso('CP-33', r.s === 404, `${r.s} «${msg(r)}».`);

// CP-32 unirse con código válido
r = await api('POST', '/vinculacion/unir', { token: cui.token, body: { codigo: C1 } });
cui.token = r.d?.token;
const red1 = await api('GET', '/vinculacion/red', { token: fam.token });
caso('CP-32', r.s === 200 && r.d.adultoMayor.id === idAM && red1.d.miembros.length === 2,
  `200; queda en el mismo adulto mayor (la red muestra ${red1.d.miembros.length} personas, sin duplicar).`);

// CP-34 PIN inválido
const pin1 = await api('POST', '/vinculacion/cuenta-paciente', { token: fam.token, body: { nombre: 'Luis', nombreUsuario: u('pacx'), password: 'ab12' } });
const pin2 = await api('POST', '/vinculacion/cuenta-paciente', { token: fam.token, body: { nombre: 'Luis', nombreUsuario: u('pacx'), password: '12345' } });
caso('CP-34', pin1.s === 400 && pin2.s === 400, `400 en ambos («ab12» y «12345»): «${msg(pin1)}».`);

// CP-45 cuidador intenta administrar la red
const g1 = await api('POST', '/vinculacion/cuenta-paciente', { token: cui.token, body: { nombre: 'Luis', nombreUsuario: u('pacy'), password: '1234' } });
const g2 = await api('DELETE', `/vinculacion/miembro/${fam.usuario.id}`, { token: cui.token });
caso('CP-45', g1.s === 403 && g2.s === 403, `403 al crear la cuenta del paciente y 403 al desvincular.`);

// CP-14 paciente sin email (lo crea el familiar)
r = await api('POST', '/vinculacion/cuenta-paciente', { token: fam.token, body: { nombre: 'Luis Prueba', nombreUsuario: u('pac'), password: '1234', email: '' } });
caso('CP-14', r.s === 201 && !r.d.usuario.email, `201; la cuenta queda sin email.`);
let pacLogin = await login(u('pac'), '1234');
let pac = pacLogin.d;

// CP-36 segunda cuenta de paciente
r = await api('POST', '/vinculacion/cuenta-paciente', { token: fam.token, body: { nombre: 'Otro', nombreUsuario: u('pac2'), password: '4321' } });
caso('CP-36', r.s === 409, `${r.s} «${msg(r)}».`);

/* --- validaciones del registro --- */
r = await api('POST', '/auth/registro', { body: { nombre: 'Rosa', nombreUsuario: 'Rosa Pérez', password: 'clave123', rol: 'CUIDADOR' } });
caso('CP-10', r.s === 400, `${r.s} «${msg(r)}».`);
r = await api('POST', '/auth/registro', { body: { nombre: 'Rosa', nombreUsuario: 'ro', password: 'clave123', rol: 'CUIDADOR' } });
caso('CP-11', r.s === 400, `${r.s} «${msg(r)}».`);
r = await api('POST', '/auth/registro', { body: { nombre: 'Copia', nombreUsuario: u('fam'), password: 'clave123', rol: 'CUIDADOR' } });
caso('CP-12', r.s === 409, `${r.s} «${msg(r)}».`);
r = await api('POST', '/auth/registro', { body: { nombre: 'Rosa', nombreUsuario: u('rosa'), password: '12345', rol: 'CUIDADOR' } });
caso('CP-13', r.s === 400, `${r.s} «${msg(r)}».`);
r = await api('POST', '/auth/registro', { body: { nombre: 'Rosa', nombreUsuario: u('rosa'), email: 'rosa@', password: 'clave123', rol: 'CUIDADOR' } });
caso('CP-15', r.s === 400, `${r.s} «${msg(r)}».`);
r = await api('POST', '/auth/registro', { body: { nombre: 'Rosa', nombreUsuario: u('rosa'), password: 'clave123', rol: 'ADMIN' } });
caso('CP-16', r.s === 400, `${r.s} «${msg(r)}».`);
r = await api('POST', '/auth/registro', { body: { nombre: 'Rosa', nombreUsuario: u('rosa'), password: 'clave123', rol: 'PACIENTE' } });
caso('CP-47', r.s === 400, `${r.s} «${msg(r)}».`);

/* --- sesión --- */
r = await api('GET', '/medicamentos');
caso('CP-17', r.s === 401, `${r.s} «${msg(r)}».`);
// token manipulado: le cambio el rol al payload pero dejo la firma original
const partes = fam.token.split('.');
const payload = JSON.parse(Buffer.from(partes[1], 'base64url').toString());
const trucho = `${partes[0]}.${Buffer.from(JSON.stringify({ ...payload, rol: 'CUIDADOR' })).toString('base64url')}.${partes[2]}`;
const vencido = jwt({ id: fam.usuario.id, rol: 'FAMILIAR', adultoMayorId: idAM, iat: 1700000000, exp: 1700003600 });
const t1 = await api('GET', '/medicamentos', { token: trucho });
const t2 = await api('GET', '/medicamentos', { token: vencido });
caso('CP-18', t1.s === 401 && t2.s === 401, `401 con token manipulado y 401 con token vencido («${msg(t2)}»).`);

/* --- medicamentos --- */
r = await api('POST', '/medicamentos', { token: pac.token, body: { nombre: 'X', dosis: '1', horario: '08:00' } });
caso('CP-03', r.s === 403, `${r.s} «${msg(r)}».`);

r = await api('POST', '/medicamentos', { token: cui.token, body: { nombre: 'Losartán', dosis: '50 mg', horario: '08:00' } });
const med1 = r.d;
let lista = await api('GET', '/medicamentos', { token: cui.token });
caso('CP-19', r.s === 201 && lista.d.some((m) => m.id === med1.id), `201 y aparece en la lista.`);

const v1 = await api('POST', '/medicamentos', { token: cui.token, body: { nombre: '', dosis: '50 mg', horario: '08:00' } });
const v2 = await api('POST', '/medicamentos', { token: cui.token, body: { nombre: 'Algo', dosis: '   ', horario: '08:00' } });
caso('CP-20', v1.s === 400 && v2.s === 400, `400 sin nombre y 400 con dosis en blanco.`);

r = await api('PUT', `/medicamentos/${med1.id}`, { token: cui.token, body: { nombre: 'Losartán', dosis: '100 mg', horario: '09:00' } });
lista = await api('GET', '/medicamentos', { token: cui.token });
const editado = lista.d.find((m) => m.id === med1.id);
caso('CP-21', r.s === 200 && editado?.dosis === '100 mg' && editado?.horario === '09:00', `200; la lista muestra 100 mg a las 09:00.`);

// CP-05 / CP-27 registrar toma (lo de la campana se mira en el navegador)
r = await api('POST', `/medicamentos/${med1.id}/tomas`, { token: pac.token, body: { administrado: true } });
const tomas = await api('GET', '/medicamentos/tomas', { token: cui.token });
const toma = tomas.d.find((t) => t.id === r.d?.id);
const tomaOk = r.s === 201 && r.d.registradoPorId === pac.usuario.id && r.d.fechaHora && toma?.registradoPor?.nombre;
caso('CP-05', tomaOk, `201; queda registrada por ${toma?.registradoPor?.nombre} a las ${new Date(r.d.fechaHora).toISOString().slice(11, 16)} UTC.`);
caso('CP-27', tomaOk, `API: la toma queda con quién y cuándo (201).`);

// CP-22 borrado lógico con historial
r = await api('DELETE', `/medicamentos/${med1.id}`, { token: cui.token });
lista = await api('GET', '/medicamentos', { token: cui.token });
const hist = await api('GET', `/medicamentos/${med1.id}/tomas`, { token: cui.token });
caso('CP-22', (r.s === 200 || r.s === 204) && !lista.d.some((m) => m.id === med1.id) && hist.s === 200 && hist.d.length === 1,
  `${r.s}; ya no está en la lista activa y su historial conserva ${hist.d.length} toma.`);

// CP-46 el familiar gestiona medicamentos
r = await api('POST', '/medicamentos', { token: fam.token, body: { nombre: 'Metformina', dosis: '850 mg', horario: '13:00' } });
const vistaCui = await api('GET', '/medicamentos', { token: cui.token });
const vistaPac = await api('GET', '/medicamentos', { token: pac.token });
caso('CP-46', r.s === 201 && vistaCui.d.some((m) => m.id === r.d.id) && vistaPac.d.some((m) => m.id === r.d.id),
  `201; aparece en la lista del cuidador y del paciente.`);
const med2 = r.d;

/* --- agenda --- */
r = await api('POST', '/agenda', { token: cui.token, body: { titulo: 'Desayuno', hora: '08:30' } });
const ag = await api('GET', '/agenda', { token: pac.token });
const ev = ag.d.find((e) => e.id === r.d?.id);
caso('CP-23', r.s === 201 && ev && JSON.stringify(ev.hora).includes('08:30'), `201; aparece en la agenda a las 08:30.`);

const h1 = await api('POST', '/agenda', { token: cui.token, body: { titulo: 'X', hora: '25:00' } });
const h2 = await api('POST', '/agenda', { token: cui.token, body: { titulo: 'X', hora: '8:5' } });
caso('CP-24', h1.s === 400 && h2.s === 400, `400 con «25:00» y con «8:5»: «${msg(h1)}».`);

const a1 = await api('POST', '/agenda', { token: pac.token, body: { titulo: 'X', hora: '10:00' } });
const a2 = await api('PUT', `/agenda/${r.d.id}`, { token: pac.token, body: { titulo: 'X', hora: '10:00' } });
caso('CP-25', a1.s === 403 && a2.s === 403, `403 al crear y 403 al editar.`);
caso('CP-26', ag.s === 200, `API: el paciente lee su agenda (200).`);

/* --- alertas --- */
r = await api('POST', '/alertas', { token: pac.token, body: {} });
const alerta = r.d;
const verCui = await api('GET', '/alertas', { token: cui.token });
const verFam = await api('GET', '/alertas', { token: fam.token });
const pend = (x) => x.d.find((a) => a.id === alerta?.id && !a.atendida);
caso('CP-06', r.s === 201 && pend(verCui) && pend(verFam), `201; pendiente y visible para el cuidador y el familiar.`);

r = await api('POST', `/alertas/${alerta.id}/atender`, { token: cui.token });
caso('CP-07', r.s === 200 && r.d.atendida && r.d.atendidaPorId === cui.usuario.id && r.d.atendidaEn,
  `200; atendida por la cuidadora el ${String(r.d.atendidaEn).slice(0, 16).replace('T', ' ')} UTC.`);

/* --- juegos --- */
// el término de la partida lo simulo mandando el resultado directo a la api
for (let i = 0; i < 3; i++) {
  r = await api('POST', '/juegos/sesiones', { token: pac.token, body: { tipoJuego: 'PALABRAS', puntaje: 500 + i * 50, aciertos: 6, errores: i, duracionSegundos: 60 + i * 10 } });
}
let ses = await api('GET', '/juegos/sesiones', { token: cui.token });
caso('CP-08', r.s === 201 && ses.d.length >= 1, `La partida terminada se guarda (201) y queda en el seguimiento.`);
const memo = ses.d.filter((s) => s.tipoJuego === 'PALABRAS');
caso('CP-29', memo.length === 3 && memo.every((s) => s.fecha && s.duracionSegundos >= 0 && s.aciertos >= 0),
  `El historial trae las ${memo.length} partidas con fecha, tiempo y aciertos.`);

r = await api('POST', '/juegos/sesiones', { token: pac.token, body: { tipoJuego: 'SOPA_LETRAS', puntaje: 700, aciertos: 5, errores: 1, duracionSegundos: 140 } });
ses = await api('GET', '/juegos/sesiones', { token: cui.token });
caso('CP-41', r.s === 201 && r.d.tipoJuego === 'SOPA_LETRAS' && ses.d.some((s) => s.id === r.d.id),
  `201 con tipo SOPA_LETRAS; aparece en el seguimiento.`);
const filtro = await api('GET', '/juegos/sesiones?tipoJuego=SOPA_LETRAS', { token: cui.token });
caso('CP-42', filtro.s === 200 && filtro.d.length === 1 && filtro.d.every((s) => s.tipoJuego === 'SOPA_LETRAS'),
  `Con el filtro llegan solo ${filtro.d.length} partida(s) de Sopa de letras (hay ${ses.d.length} en total).`);

/* --- calendario --- */
const manana = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
r = await api('POST', '/calendario', { token: cui.token, body: { titulo: 'Control médico', fecha: manana, hora: '10:30' } });
const cal = await api('GET', '/calendario', { token: pac.token });
caso('CP-39', r.s === 201 && cal.d.some((e) => e.id === r.d.id), `201; el paciente lo ve en su calendario (${manana} 10:30).`);
r = await api('POST', '/calendario', { token: pac.token, body: { titulo: 'X', fecha: manana } });
caso('CP-40', r.s === 403, `${r.s} «${msg(r)}».`);

/* --- familia B, para probar el aislamiento --- */
await api('POST', '/auth/registro', { body: { nombre: 'Familia B', nombreUsuario: u('famb'), password: 'clave123', rol: 'FAMILIAR' } });
let famB = (await login(u('famb'), 'clave123')).d;
famB.token = (await api('POST', '/vinculacion/paciente', { token: famB.token, body: { nombre: 'Ana B' } })).d.token;
const medB = (await api('POST', '/medicamentos', { token: famB.token, body: { nombre: 'Atorvastatina', dosis: '20 mg', horario: '21:00' } })).d;

const iso1 = await api('PUT', `/medicamentos/${med2.id}`, { token: famB.token, body: { nombre: 'X', dosis: '1', horario: '1' } });
const iso2 = await api('POST', `/alertas/${alerta.id}/atender`, { token: famB.token });
caso('CP-04', iso1.s === 404 && iso2.s === 404, `404 al editar un medicamento ajeno y 404 al atender una alerta ajena.`);
r = await api('GET', `/medicamentos/${medB.id}/tomas`, { token: cui.token });
caso('CP-30', r.s === 404, `${r.s} «${msg(r)}».`);

/* --- red de apoyo --- */
r = await api('DELETE', `/vinculacion/miembro/${fam.usuario.id}`, { token: fam.token });
caso('CP-37', r.s === 400, `${r.s} «${msg(r)}».`);
r = await api('DELETE', `/vinculacion/miembro/${pac.usuario.id}`, { token: fam.token });
caso('CP-38', r.s === 409, `${r.s} «${msg(r)}».`);

// CP-43 cuenta de cuidador creada por el familiar
r = await api('POST', '/vinculacion/cuenta-cuidador', { token: fam.token, body: { nombre: 'Marta Cuidadora', nombreUsuario: u('cui2'), password: 'clave123' } });
const cui2 = await login(u('cui2'), 'clave123');
const est = await api('GET', '/vinculacion/estado', { token: cui2.d?.token });
caso('CP-43', r.s === 201 && r.d.usuario.rol === 'CUIDADOR' && cui2.s === 200 && cui2.d.usuario.adultoMayorId === idAM && est.d.vinculado,
  `201; al iniciar sesión ya viene vinculada (no pasa por /vincular).`);

// CP-35 (la parte de api): el paciente entra con su PIN
caso('CP-35', pacLogin.s === 200 && pacLogin.d.usuario.rol === 'PACIENTE', `API: login con PIN 200, rol PACIENTE.`);

// CP-48 el cuidador no recibe el código
const redC = await api('GET', '/vinculacion/red', { token: cui.token });
const estC = await api('GET', '/vinculacion/estado', { token: cui.token });
caso('CP-48', redC.s === 200 && redC.d.codigo === null && estC.d.codigo === null, `API: /red y /estado entregan el código en null.`);

// CP-52 el paciente no puede unirse con código
r = await api('POST', '/vinculacion/unir', { token: pac.token, body: { codigo: C1 } });
caso('CP-52', r.s === 403, `${r.s} «${msg(r)}».`);

// CP-49 / CP-50 desvincular corta el acceso y el código viejo deja de servir
const sesionAbierta = cui.token;
const antes = await api('GET', '/medicamentos', { token: sesionAbierta });
r = await api('DELETE', `/vinculacion/miembro/${cui.usuario.id}`, { token: fam.token });
const C2 = r.d?.codigo;
const despues = await api('GET', '/medicamentos', { token: sesionAbierta });
caso('CP-49', antes.s === 200 && r.s === 200 && despues.s === 409 && C2 && C2 !== C1,
  `Antes 200; tras desvincular, su sesión recibe ${despues.s} y el código cambia de ${C1} a ${C2}.`);
cui = (await login(u('cui'), 'clave123')).d;
r = await api('POST', '/vinculacion/unir', { token: cui.token, body: { codigo: C1 } });
const r2 = await api('POST', '/vinculacion/unir', { token: cui.token, body: { codigo: C2 } });
caso('CP-50', r.s === 404 && r2.s === 200, `${r.s} con el código anterior; con el vigente se une (200).`);
cui.token = r2.d.token;

// CP-51 renovar
r = await api('POST', '/vinculacion/codigo', { token: fam.token });
const C3 = r.d?.codigo;
await api('POST', '/auth/registro', { body: { nombre: 'Libre', nombreUsuario: u('libre'), password: 'clave123', rol: 'FAMILIAR' } });
const libre = (await login(u('libre'), 'clave123')).d;
const conViejo = await api('POST', '/vinculacion/unir', { token: libre.token, body: { codigo: C2 } });
const cuiRenueva = await api('POST', '/vinculacion/codigo', { token: cui.token });
caso('CP-51', r.s === 200 && C3 !== C2 && conViejo.s === 404 && cuiRenueva.s === 403,
  `Familiar: 200, código nuevo ${C3}; el anterior da 404; el cuidador recibe 403.`);

/* --- CP-28: SOS de un paciente sin adulto mayor --- */
// por la app ya no se puede crear un paciente suelto (lo crea siempre la familia),
// así que lo meto directo en la BD con Prisma. Solo si la BD es local, por si acaso.
const bdLocal = /@(localhost|127\.0\.0\.1)[:/]/.test(process.env.DATABASE_URL || '');
if (bdLocal) {
  const { PrismaClient } = await import('@prisma/client');
  const { default: bcrypt } = await import('bcryptjs');
  const prisma = new PrismaClient();
  await prisma.usuario.create({
    data: { nombre: 'Paciente sin vincular', nombreUsuario: u('pac.suelto'), password: await bcrypt.hash('1234', 10), rol: 'PACIENTE' },
  });
  await prisma.$disconnect();
  const suelto = (await login(u('pac.suelto'), '1234')).d;
  r = await api('POST', '/alertas', { token: suelto?.token, body: {} });
  const salud = await api('GET', '/health');
  caso('CP-28', r.s === 409 && salud.s === 200, `${r.s} «${msg(r)}»; el servidor sigue respondiendo (sin caerse).`);
} else {
  console.log('SALTO CP-28  falta DATABASE_URL apuntando a la BD local (lo necesito para armar el paciente sin vincular).');
}

writeFileSync(new URL('./resultados.json', import.meta.url), JSON.stringify({ suf, idAM, resultados }, null, 2));
const fallas = Object.entries(resultados).filter(([, v]) => !v.ok).map(([k]) => k);
console.log(`\n${Object.keys(resultados).length} casos ejecutados; fallas: ${fallas.length ? fallas.join(', ') : 'ninguna'}`);
process.exit(fallas.length ? 1 : 0);
