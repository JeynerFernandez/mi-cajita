# 🐷 Mi Cajita

## 1. Probarla ya
Descomprime y abre `index.html` (necesitas internet para SweetAlert y los gráficos).
Sin configurar nada guarda los datos solo en ese navegador.

## 2. Crear la base de datos (Supabase, plan gratis)
1. Entra a https://supabase.com, crea una cuenta y un **New project**.
2. **SQL Editor** → pega todo `supabase.sql` → **Run**.
3. **Authentication → Users → Add user**: tu correo y contraseña (marca *Auto Confirm User*).
4. En los ajustes de Authentication desactiva **Allow new users to sign up**.
5. Copia la **Project URL** y la **publishable key** (Settings → API Keys, o botón *Connect*).
6. Pégalas en `js/config.js`. Nunca uses la clave *secret*.

## 3. Publicarla (Netlify)
1. Entra a https://app.netlify.com/drop e inicia sesión.
2. Arrastra la carpeta `cajita` (con `config.js` ya lleno).
3. Te da un enlace. Ábrelo en tu PC y tu laptop con el mismo correo y contraseña.

Para actualizar, vuelve a subir la carpeta en la sección *Deploys* de tu sitio.

## Pasar lo que anotaste en modo local
Antes de configurar: **Ajustes → Descargar copia**. Ya conectado: **Restaurar copia**.

## Cómo calcula la cajita
- Semana: lunes a domingo. El lunes siguiente te pide el aporte.
- Te quedó = ingresos − gastos (+ retiros de esa semana) − reserva que definas.
- Automático según cuánto gastaste de lo ganado: hasta 20% → guardas 50%; hasta 35% → 40%; hasta 50% → 30%; más → 20%.
- Nunca te pide más de lo disponible. Se redondea hacia abajo a soles enteros.

## A tener en cuenta
- El aviso aparece al **abrir** la web. Para que te avise solo, usa el botón del calendario.
- El proyecto gratis de Supabase se puede pausar tras una semana sin uso; se reactiva desde su panel.
