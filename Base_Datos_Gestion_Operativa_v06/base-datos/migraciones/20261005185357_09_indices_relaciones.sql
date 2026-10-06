-- Sistema de gestion operativa v0.6. Identificadores en espanol ASCII.


DO $$
DECLARE restriccion_actual record; columnas_indice text; nombre_indice text;
BEGIN
 FOR restriccion_actual IN SELECT restriccion_tabla.oid,restriccion_tabla.conrelid,restriccion_tabla.conkey,tabla_catalogo.relname FROM pg_constraint restriccion_tabla JOIN pg_class tabla_catalogo ON tabla_catalogo.oid=restriccion_tabla.conrelid WHERE restriccion_tabla.contype='f' AND restriccion_tabla.connamespace='operacion'::regnamespace LOOP
  SELECT string_agg(quote_ident(atributo_columna.attname),',' ORDER BY posicion_columna.ord) INTO columnas_indice FROM unnest(restriccion_actual.conkey) WITH ORDINALITY posicion_columna(attnum,ord) JOIN pg_attribute atributo_columna ON atributo_columna.attrelid=restriccion_actual.conrelid AND atributo_columna.attnum=posicion_columna.attnum;
  IF NOT EXISTS(SELECT 1 FROM pg_index partida_actual WHERE partida_actual.indrelid=restriccion_actual.conrelid AND partida_actual.indisvalid AND partida_actual.indpred IS NULL AND (partida_actual.indkey::smallint[])[0:cardinality(restriccion_actual.conkey)-1] @> restriccion_actual.conkey AND cardinality((partida_actual.indkey::smallint[])[0:cardinality(restriccion_actual.conkey)-1])=cardinality(restriccion_actual.conkey)) THEN
   nombre_indice:='fk_'||restriccion_actual.relname||'_'||substr(md5(columnas_indice),1,8);
   EXECUTE format('CREATE INDEX %I ON operacion.%I(%s)',nombre_indice,restriccion_actual.relname,columnas_indice);
  END IF;
 END LOOP;
END $$;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA seguridad FROM PUBLIC;
