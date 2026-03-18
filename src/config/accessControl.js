const normalizeEmail = (email = '') => String(email).trim().toLowerCase();

const STUDENT_EMAILS = [
     'briseyda.arbizu.valladolid@vallegrande.edu.pe',
     'eduardo.azaldegui@vallegrande.edu.pe',
     'edy.beingolea@vallegrande.edu.pe',
     'leandro.cahuana@vallegrande.edu.pe',
     'hancel.cardenas.trujillo@vallegrande.edu.pe',
     'dayron.casas.sanchez@vallegrande.edu.pe',
     'carlos.caycho.casas@vallegrande.edu.pe',
     'jennifer.cubillas.c@vallegrande.edu.pe',
     'roberto.espinoza.n@vallegrande.edu.pe',
     'aixa.gonzalesdelvalle.aburto@vallegrande.edu.pe',
     'carlos.guerrero@vallegrande.edu.pe',
     'andre.hermoza.gutierrez@vallegrande.edu.pe',
     'dario.huaman.conca@vallegrande.edu.pe',
     'leonardo.huaman.mezarina@vallegrande.edu.pe',
     'kevin.huaman.vilcapuma@vallegrande.edu.pe',
     'lionel.huamani@vallegrande.edu.pe',
     'luis.huaraca.h@vallegrande.edu.pe',
     'jesus.huaripaucar@vallegrande.edu.pe',
     'paul.huayhua.jaquehua@vallegrande.edu.pe',
     'marco.infante.agurto@vallegrande.edu.pe',
     'yumsum.jarpe.casani@vallegrande.edu.pe',
     'maylin.jauregui@vallegrande.edu.pe',
     'samuel.justiniani.lancho@vallegrande.edu.pe',
     'christopher.leyva.chumpitaz@vallegrande.edu.pe',
     'karla.magallanes.vicente@vallegrande.edu.pe',
     'angelina.napaico.valencia@vallegrande.edu.pe',
     'luis.ordonez.lopez@vallegrande.edu.pe',
     'jhoss.palomino.benito@vallegrande.edu.pe',
     'asumi.penafiel.villafuerte@vallegrande.edu.pe',
     'salvador.quispe.cardenas@vallegrande.edu.pe',
     'fabrizio.ramirez.sanchez@vallegrande.edu.pe',
     'keller.rejas@vallegrande.edu.pe',
     'luis.rivas@vallegrande.edu.pe',
     'genesis.rodriguez.arcos@vallegrande.edu.pe',
     'duban.napan.salas@vallegrande.edu.pe',
     'jesus.sanchez.miranda@vallegrande.edu.pe',
     'luis.sanchez.romero@vallegrande.edu.pe',
     'jhon.silva.laura@vallegrande.edu.pe',
     'carlos.tomi.chanta@vallegrande.edu.pe',
     'victor.torreblanca.franco@vallegrande.edu.pe',
     'jose.valenzuela.casas@vallegrande.edu.pe',
     'snayder.vicente@vallegrande.edu.pe',
     'junior.vicente.lopez@vallegrande.edu.pe',
     'marilyn.vilcapuma.trujillo@vallegrande.edu.pe',
].map(normalizeEmail);

export const TUTOR_EMAILS = [
     'isael.fatama@vallegrande.edu.pe',
     'lmanzo@vallegrande.edu.pe',
].map(normalizeEmail);

export const ALLOWED_EMAILS = Array.from(new Set([
     ...TUTOR_EMAILS,
     ...STUDENT_EMAILS,
]));

export const isAllowedEmail = (email) => ALLOWED_EMAILS.includes(normalizeEmail(email));

export const isTutorEmail = (email) => TUTOR_EMAILS.includes(normalizeEmail(email));
