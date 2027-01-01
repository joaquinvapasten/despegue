// Datos inventados para la demostración. Ninguna persona, institución u oferta es real.

const en = d => new Date(Date.now() + d * 864e5).toISOString().slice(0, 10);
const persona = (estado, r, i, c, p, calza, falta) => ({
  estado, calza, falta, historial: [], desglose: { requisitos: r, interes: i, condiciones: c, probabilidad: p },
});
const oferta = (id, cargo, institucion, cierre, extra) => ({
  id, cargo, institucion, cierre: cierre == null ? '' : en(cierre), cierreNota: '', lugar: 'Santiago', modalidad: 'Híbrida', tipo: 'empleo',
  renta: 'No publicada', publicada: en(-4), encontrada: en(-1), fuente: 'Portal de ejemplo', url: 'https://example.com/', requisitos: [], ...extra,
});

export const ofertasDemo = () => ({
  version: 1,
  personas: { antonia: { nombre: 'Antonia' }, bruno: { nombre: 'Bruno' } },
  ofertas: [
    oferta('demo-1', 'Analista de estudios sociales', 'Centro de Estudios Ejemplo', 2, {
      renta: '$1.450.000 brutos', resumen: 'Análisis de encuestas y redacción de informes para proyectos de desarrollo local.',
      requisitos: ['Título en Ciencias Sociales', 'Manejo de R o Stata', 'Deseable: 1 año de experiencia'],
      personas: {
        antonia: persona('nueva', 35, 18, 15, 14, ['Maneja R', 'Experiencia con encuestas'], ['Meses de experiencia']),
        bruno: persona('nueva', 24, 12, 15, 9, ['Redacción de informes'], ['No maneja R ni Stata']),
      },
    }),
    oferta('demo-2', 'Profesional de participación ciudadana', 'Municipalidad de Villa Ejemplo', 6, {
      renta: '$1.250.000 brutos', modalidad: 'Presencial', tipo: 'honorarios', resumen: 'Talleres con organizaciones vecinales y seguimiento de compromisos.',
      requisitos: ['Título profesional', 'Manejo de grupos'],
      personas: { bruno: persona('nueva', 34, 17, 12, 15, ['Trabajo con comunidades', 'Manejo de grupos'], ['Disponibilidad los sábados']) },
    }),
    oferta('demo-3', 'Sistematización de entrevistas', 'Consultora Ficticia', 20, {
      renta: '$600.000 por proyecto', modalidad: 'A distancia', tipo: 'consultoria', resumen: 'Codificación de 30 entrevistas e informe final en seis semanas.',
      requisitos: ['Experiencia en análisis cualitativo'],
      personas: { antonia: persona('lista', 33, 14, 14, 16, ['Codificación en Atlas.ti'], []) },
    }),
    oferta('demo-4', 'Asistente de investigación', 'Universidad de Ejemplo', null, {
      resumen: 'Apoyo en revisión de literatura y trabajo de campo.', requisitos: ['Licenciatura'],
      personas: { antonia: persona('enviada', 36, 19, 10, 13, ['Trayectoria académica'], []) },
    }),
  ],
});

export const perfilDemo = () => ({
  nombre: 'Antonia Ejemplo',
  contacto: { correo: 'antonia@example.com', ciudad: 'Santiago, Chile' },
  secciones: { educacion: 'Educación', experiencia: 'Experiencia', habilidades: 'Habilidades' },
  entradas: {
    licenciatura: { seccion: 'educacion', titulo: 'Licenciatura en Sociología', fecha: '2022 – 2026', institucion: 'Universidad de Ejemplo', lugar: 'Santiago, Chile', texto: '**Distinción** por rendimiento académico.' },
    asistente: { seccion: 'experiencia', titulo: 'Asistente de investigación', fecha: '2025', institucion: 'Centro Ficticio', lugar: 'Santiago, Chile', texto: 'Limpieza y análisis de una encuesta de 1.200 casos en R.' },
    practica: { seccion: 'experiencia', titulo: 'Práctica profesional', fecha: '2026', institucion: 'Fundación Inventada', lugar: 'Santiago, Chile', texto: 'Apoyo en el área de estudios.', pendiente: 'Falta contar qué hizo y con qué resultado.' },
    software: { seccion: 'habilidades', titulo: 'Software', texto: 'R, Excel, Atlas.ti.' },
  },
});

export const versionesDemo = () => ({
  investigacion: {
    nombre: 'Investigación', orden: 1, aprobado: true, titular: 'Socióloga', perfil: 'Socióloga con experiencia en análisis de encuestas y entrevistas.',
    secciones: [{ id: 'educacion', entradas: ['licenciatura'] }, { id: 'experiencia', entradas: ['asistente', 'practica'] }, { id: 'habilidades', entradas: ['software'] }],
  },
  estado: {
    nombre: 'Sector público', orden: 2, aprobado: false, titular: 'Socióloga', perfil: 'Socióloga con formación en políticas públicas.',
    secciones: [{ id: 'educacion', entradas: ['licenciatura'] }, { id: 'experiencia', entradas: ['practica'] }],
  },
});
