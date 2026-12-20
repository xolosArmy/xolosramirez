# Xolos Ramírez TV en GTM y GA4

El módulo de últimos episodios se carga en [el catálogo en español](https://xolosramirez.com/xolos-disponibles.html) y [el catálogo en inglés](https://xolosramirez.com/en/available-xolos.html). Cada interacción produce un mensaje con `event` en `dataLayer`. La etiqueta de evento de GTM debe enviarlo al flujo web de GA4. Evita el envío paralelo con `gtag`.

## Eventos y significado

Todos incluyen `page_lang` con valor `es` o `en`. Los demás parámetros dependen de la interacción.

| Evento | Qué mide | Parámetros específicos |
| --- | --- | --- |
| `xr_tv_banner_click` | Clic en la franja que lleva al bloque de TV | `video_id`, `origin` |
| `xr_tv_facade_play` | Clic que carga el reproductor de un episodio | `video_id`, `tv_slot`, `tv_program`, `aspect_ratio` |
| `xr_tv_watch_external` | Clic para abrir un episodio en el sitio de TV | `video_id`, `tv_slot`, `origin` |
| `xr_tv_channel_cta` | Clic en el enlace al canal del bloque | `origin` |
| `xr_tv_assisted_intent` | Clic de contacto posterior a la activación de un episodio | `last_video_id`, `target_channel`, `tv_cta_location` |

Solo cargar el reproductor o abrir un episodio externo establece el último episodio en la pestaña. El clic indica una acción sobre el reproductor. Para medir tiempo visto o reproducción efectiva haría falta otra señal del reproductor. La asistencia registra intención. El envío de un mensaje y la reserva se confirman por separado.

La atribución usa `sessionStorage` del mismo origen y pestaña. Su duración puede diferir de la sesión de GA4. Si el navegador impide guardar o leer la interacción, se omite la asistencia. Para el mismo enlace, episodio y canal, se omiten los clics repetidos durante 1,5 segundos. El módulo solo observa clics en las páginas que lo cargan.

## Comprobar la configuración de GTM

1. Abre el contenedor `GTM-MGTMWN7T` y revisa tanto la versión publicada como el espacio de trabajo. Busca etiquetas de evento GA4 que ya capturen estos nombres, incluidos activadores genéricos y expresiones regulares.
2. En **Vista previa**, conecta el catálogo y activa un episodio. Selecciona `xr_tv_facade_play` en Tag Assistant. Si ya se activa una etiqueta para el flujo web correcto, reutilízala. Si se activan dos, corrige el solapamiento antes de publicar.
3. Si falta el reenvío, prepara un activador de **Evento personalizado** con coincidencia por expresión regular y esta lista exacta.

   ```text
   ^xr_tv_(banner_click|facade_play|watch_external|channel_cta|assisted_intent)$
   ```

4. Vincula el activador a una etiqueta **Google Analytics – Evento de GA4** con el ID de medición del flujo web de `xolosramirez.com`. Usa la variable integrada `{{Event}}` para el nombre del evento. Define variables de capa de datos para los parámetros de la tabla, incluido `page_lang`, y asigna cada una a su nombre homónimo. Comprueba que los campos ausentes no hereden valores del episodio anterior.
5. Mantén intactas las reglas de consentimiento y de leads. Evita añadir URL de contacto, teléfono, dirección de correo, asunto, texto del mensaje o parámetros de consulta. No crees conversiones ni marques estos eventos como eventos clave.

## Prueba controlada antes de publicar

Usa una sesión de prueba con consentimiento de analítica y sin bloqueo de etiquetas. Los clics de contacto activan también los eventos comerciales habituales. Registra la hora de la prueba y cancela la apertura del cliente sin enviar mensajes.

1. En una pestaña limpia, pulsa un contacto antes de activar TV. Debe haber cero asistencias. El clic en la franja por sí solo tampoco habilita la atribución.
2. Activa un episodio en el bloque de TV. Comprueba `xr_tv_facade_play` y anota `video_id`. En esa pestaña, prueba WhatsApp de ficha, el flotante y un enlace de correo. Espera una asistencia por acción, con el mismo `last_video_id` y estas combinaciones.

   | Acción | `target_channel` | `tv_cta_location` |
   | --- | --- | --- |
   | WhatsApp en ficha | `whatsapp` | `profile_card` |
   | WhatsApp flotante | `whatsapp` | `floating` |
   | Correo | `email` | `profile_card`, `inline` o `footer` |
   | Conversar sobre el ejemplar | `contact_form` | `profile_card` |
   | Agendar videollamada | `video_call` | `inline` |

3. Abre un segundo episodio mediante el enlace externo. Vuelve a la pestaña original y prueba otro contacto. El identificador debe corresponder al segundo episodio. Repite en inglés y confirma `page_lang=en`.
4. Para cada evento, verifica un solo disparo de la etiqueta de TV en Tag Assistant. Compara los eventos comerciales con la misma acción antes de activar TV. `xolos_generate_lead` conserva su mapeo a `generate_lead` y `qualified_contact_intent` mantiene sus condiciones.
5. En **GA4 → Administrar → DebugView**, selecciona el dispositivo de prueba y abre el evento para inspeccionar los parámetros. En **Informes → En tiempo real**, revisa el recuento por nombre. Si realizaste cambios en GTM, publícalos únicamente después de validarlos y repite la comprobación fuera de Vista previa con la versión publicada.

Si el evento falta en Tag Assistant, revisa la carga del módulo, el consentimiento y la secuencia de clics. Si aparece y la etiqueta no se activa, revisa activadores, excepciones y la versión del contenedor. Si la etiqueta se activa y GA4 no lo recibe, confirma el flujo, la propiedad, los filtros, el dispositivo de depuración y los bloqueos del navegador.

## Referencias

[La capa de datos](https://developers.google.com/tag-platform/tag-manager/datalayer?hl=es) · [Activadores de eventos personalizados](https://support.google.com/tagmanager/answer/7679219?hl=es) · [Eventos de GA4 con GTM](https://support.google.com/tagmanager/answer/13034206?hl=es) · [DebugView](https://support.google.com/analytics/answer/7201382?hl=es) · [En tiempo real](https://support.google.com/analytics/answer/9271392?hl=es)
