/** Iconos del Figma (4:8 buscar, 4:11 volver, 4:16 sin conexión, 4:19 cerrar, 4:22 check): trazo en 24 dp. */

type Props = { className?: string };

function Trazo({ className, children }: Props & { children: React.ReactNode }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {children}
    </svg>
  );
}

export function IconoBuscar(p: Props) {
  return (
    <Trazo {...p}>
      <circle cx="10.5" cy="10.5" r="6.5" />
      <path d="M15.5 15.5 20 20" />
    </Trazo>
  );
}

export function IconoVolver(p: Props) {
  return (
    <Trazo {...p}>
      <path d="M14.5 5.5 8 12l6.5 6.5" />
    </Trazo>
  );
}

export function IconoCerrar(p: Props) {
  return (
    <Trazo {...p}>
      <path d="M6.5 6.5l11 11M17.5 6.5l-11 11" />
    </Trazo>
  );
}

export function IconoCheck(p: Props) {
  return (
    <Trazo {...p}>
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </Trazo>
  );
}

export function IconoSinConexion(p: Props) {
  return (
    <Trazo {...p}>
      <path d="M3 3l18 18" />
      <path d="M8.5 16.5a5 5 0 0 1 7 0" />
      <path d="M5 13a10 10 0 0 1 5.2-2.8" />
      <path d="M14.5 10.4A10 10 0 0 1 19 13" />
      <path d="M2 9.5a15 15 0 0 1 4.6-2.9" />
      <path d="M11 5.6A15 15 0 0 1 22 9.5" />
      <circle cx="12" cy="19.5" r="0.6" fill="currentColor" />
    </Trazo>
  );
}

/* Figma v3, 65:4: los del formulario. */

export function IconoMas(p: Props) {
  return (
    <Trazo {...p}>
      <path d="M12 4.5v15M4.5 12h15" />
    </Trazo>
  );
}

export function IconoMenos(p: Props) {
  return (
    <Trazo {...p}>
      <path d="M4.5 12h15" />
    </Trazo>
  );
}

export function IconoSubir(p: Props) {
  return (
    <Trazo {...p}>
      <path d="M12 19.5v-15M5.5 11 12 4.5l6.5 6.5" />
    </Trazo>
  );
}

export function IconoBajar(p: Props) {
  return (
    <Trazo {...p}>
      <path d="M12 4.5v15M5.5 13l6.5 6.5 6.5-6.5" />
    </Trazo>
  );
}

export function IconoQuitar(p: Props) {
  return (
    <Trazo {...p}>
      <path d="M4.5 6.5h15M9 6.5v-3h6v3M6.5 6.5l1 14h9l1-14" />
    </Trazo>
  );
}

export function IconoEditar(p: Props) {
  return (
    <Trazo {...p}>
      <path d="M4.5 19.5l1-4.5L16.5 4l3.5 3.5L9 18.5l-4.5 1Z" />
    </Trazo>
  );
}

export function IconoBorrar(p: Props) {
  return (
    <Trazo {...p}>
      <path d="M8.5 5.5h12v13h-12L3 12l5.5-6.5ZM12 9.5l5 5M17 9.5l-5 5" />
    </Trazo>
  );
}

export function IconoDesplegar(p: Props) {
  return (
    <Trazo {...p}>
      <path d="M5.5 9l6.5 6.5L18.5 9" />
    </Trazo>
  );
}

export function IconoAviso(p: Props) {
  return (
    <Trazo {...p}>
      <path d="M12 4 2.5 20h19L12 4ZM12 10.5v4.5" />
      <circle cx="12" cy="17.5" r="0.4" fill="currentColor" />
    </Trazo>
  );
}

export function IconoOcultar(p: Props) {
  return (
    <Trazo {...p}>
      <path d="M3.5 3.5l17 17M10 6.2A9.5 9.5 0 0 1 21 12a14 14 0 0 1-2.8 3.6M6.2 7.8A14 14 0 0 0 3 12a9.7 9.7 0 0 0 12 5.2M10 10a3 3 0 0 0 4 4" />
    </Trazo>
  );
}
