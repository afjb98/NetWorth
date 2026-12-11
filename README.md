# NetWorth — Persönliches Gesamtvermögen-Dashboard (PWA)

Eigenständige PWA für PC & iPhone zur Übersicht deines gesamten Vermögens in EUR:
- **Gold** (Barren / Münzen in g oder oz)
- **ETFs** (Anteile × Auto-Kurs in EUR)
- **Bitcoin** (BTC / Sats × Live-Kurs in EUR)
- **Pokémon** (Read-Only Anbindung an `owner_vault` + `catalog_compact.json`)

## Einrichtung (einmalig)
1. **Supabase-Sync aktivieren (optional, für PC ↔ iPhone Sync):**
   Führe das kurze SQL aus `supabase_setup.sql` im SQL-Editor deines bestehenden Supabase-Projekts aus.
2. **GitHub Pages deployen:**
   Dieses Verzeichnis als neues GitHub-Repo pushen und in den Repo-Settings unter **Pages → Deploy from a branch (`main` / `/ (root)`)** aktivieren.
   Die GitHub Action `.github/workflows/update-prices.yml` aktualisiert `data/market_prices.json` automatisch Mo–Fr alle 2 Stunden (und kann auch jederzeit manuell unter *Actions* gestartet werden).
3. **iPhone:**
   GitHub-Pages-URL in Safari öffnen → Teilen → *Zum Home-Bildschirm* → oben rechts einmalig mit deinem bestehenden Supabase-Login anmelden.
