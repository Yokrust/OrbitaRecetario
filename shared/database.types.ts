/**
 * Tipos de la base de datos de Supabase para `createClient<Database>()`.
 *
 * Escritos a mano con la misma forma que genera `supabase gen types typescript`, pero con las
 * columnas JSONB tipadas según el contrato (shared/tipos.ts) en lugar de `Json`. Así
 * `supabase.from("recetas").select("*")` devuelve directamente `Receta[]`.
 *
 * Si cambias las migraciones, actualiza este archivo. Para comparar con lo generado:
 *   supabase gen types typescript --local > /tmp/generado.ts
 */
import type {
  Categoria,
  Ingrediente,
  ParametrosPorTamano,
  ParametrosTecnicos,
  Receta,
  Servicio,
  Temperatura,
} from "./tipos";

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

/** Fila de public.recetas: idéntica a Receta (tipo mapeado para que encaje en Record<string, unknown>). */
type RecetaFila = { [K in keyof Receta]: Receta[K] };

/** Campos con valor por defecto en la base de datos: opcionales al insertar. */
type ConDefecto =
  | "id"
  | "servicio"
  | "temperatura"
  | "rendimiento_base_oz"
  | "rendimiento"
  | "tamanos_disponibles"
  | "vasos"
  | "vaso"
  | "pasos"
  | "hielo_g"
  | "garnish"
  | "parametros"
  | "parametros_por_tamano"
  | "foto_url"
  | "leches_alternativas"
  | "alergenos"
  | "notas"
  | "activa"
  | "orden"
  | "actualizada_en";

type RecetaInsert = Omit<RecetaFila, ConDefecto> & Partial<Pick<RecetaFila, ConDefecto>>;

export type Database = {
  public: {
    Tables: {
      recetas: {
        Row: RecetaFila;
        Insert: RecetaInsert;
        Update: Partial<RecetaFila>;
        Relationships: [];
      };
      encargados: {
        Row: { user_id: string; nombre: string | null; creado_en: string };
        Insert: { user_id: string; nombre?: string | null; creado_en?: string };
        Update: { user_id?: string; nombre?: string | null; creado_en?: string };
        Relationships: [];
      };
    };
    Views: { [_ in never]: never };
    Functions: {
      buscar_recetas: { Args: { q: string }; Returns: RecetaFila[] };
      es_encargado: { Args: Record<PropertyKey, never>; Returns: boolean };
      f_unaccent: { Args: { texto: string }; Returns: string };
      ingredientes_validos: { Args: { ingredientes: Ingrediente[]; tamanos: number[] }; Returns: boolean };
      vasos_admitidos: { Args: Record<PropertyKey, never>; Returns: string[] };
      vasos_validos: { Args: { vasos: string[] }; Returns: boolean };
      cantidades_por_vaso_validas: { Args: { ingredientes: Ingrediente[]; vasos: string[] }; Returns: boolean };
      vasos_y_tamanos_coinciden: {
        Args: { vasos: string[]; tamanos: number[]; base: number | null };
        Returns: boolean;
      };
      espresso_en_shots: { Args: { ingredientes: Ingrediente[] }; Returns: boolean };
      parametros_por_tamano_validos: {
        Args: { por_tamano: ParametrosPorTamano; base: number | null; tamanos: number[] };
        Returns: boolean;
      };
      parametros_validos: { Args: { parametros: ParametrosTecnicos }; Returns: boolean };
    };
    Enums: {
      categoria_receta: Categoria;
      servicio_receta: Servicio;
      temperatura_receta: Temperatura;
    };
    CompositeTypes: { [_ in never]: never };
  };
};

export type Tables<T extends keyof Database["public"]["Tables"]> = Database["public"]["Tables"][T]["Row"];
export type TablesInsert<T extends keyof Database["public"]["Tables"]> = Database["public"]["Tables"][T]["Insert"];
export type TablesUpdate<T extends keyof Database["public"]["Tables"]> = Database["public"]["Tables"][T]["Update"];
export type Enums<T extends keyof Database["public"]["Enums"]> = Database["public"]["Enums"][T];
