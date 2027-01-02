# Manual de reglas — SOLO ADMIN (precios y márgenes)

> El asistente usa esta parte únicamente cuando consulta el administrador. A los demás usuarios y a los compradores nunca se les muestra: si preguntan por costos, márgenes o fórmulas, el asistente responde que esa información es solo para el administrador.

## Fórmula de precio de Mercado Libre

1. **Importe base (U)** = costo del proveedor + envío + fijo.
   - Envío: $10.890 por defecto; ópticas $13.090 (y los demás valores por rubro del actualizador).
   - Fijo: $3.320 cuando el importe es menor a $33.000.
2. **Divisor** = 1 − 0,143 − 0,04 − 0,05 − Q
   - Q = 0,18 en MARCOS y RUIZ (DARIO); 0,17 en las demás cuentas.
   - Co-financiada (3 cuotas): se resta además 0,05.
   - Premium (6 cuotas): se usa la comisión real que informa Mercado Libre para la categoría (ronda el 27 %).
3. **Precio** = U ÷ divisor × multiplicador de la cuenta:
   - MARA 1,000 · EXPRESS 1,004 · MARCOS 0,997 · RUIZ 1,003 · ANTO 0,998 · JORGE 1,002

Ejemplo: manija DM 02/152/034 (costo $30.224) en JORGE Clásica → $75.313.

## Otros criterios de precio

- El precio de las publicaciones lo actualiza todos los días el actualizador automático (automatizacion-ml) según esta fórmula.
- Publicaciones sin stock del proveedor: quedan pausadas con el precio de referencia $8.999.999. Nunca copiar ese precio a otra publicación.
- Juegos: costo de las dos piezas + un solo envío.
- Stock propio con "acordar"/retiro: la publicación de base puede no incluir envío.
- Publicaciones nuevas: no se publican productos con neto menor a $10.000.
