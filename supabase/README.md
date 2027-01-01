# Cuentas

La base de datos de «Tu personaje», en [Supabase](https://supabase.com). `migrations/` tiene toda su forma y sus permisos.

Para ponerla en marcha:

1. Aplica las migraciones, por orden, en un proyecto de Supabase.
2. En Google Cloud, crea un cliente de OAuth de tipo «Aplicación web» con la dirección de la web como origen de JavaScript autorizado.
3. En Supabase, activa el acceso con Google con ese cliente y desactiva el acceso con correo, para que cada cuenta sea de verdad de una persona.
4. Pon en `web/backend.ts` la dirección del proyecto, la clave **pública** (`sb_publishable_…`) y el identificador del cliente de Google.

La clave secreta de Supabase (`sb_secret_…`) y el secreto de Google no hacen falta en este repositorio, y no deben acabar nunca en él.
