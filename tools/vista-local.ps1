# Levanta la app de ESTA carpeta (la rama de la sesión) en http://localhost:3000 y la va actualizando sola
# cada vez que se guarda un cambio. Para apagarla: Ctrl+C en esta ventana (no queda nada prendido).
#
# Uso (desde la carpeta del repo o de un worktree):
#   powershell -ExecutionPolicy Bypass -File tools\vista-local.ps1            # datos de ejemplo
#   powershell -ExecutionPolicy Bypass -File tools\vista-local.ps1 -Real      # base real (necesita app\.env)
#   powershell -ExecutionPolicy Bypass -File tools\vista-local.ps1 -Puerto 3001
param(
  [int]$Puerto = 3000,
  [switch]$Real
)
$ErrorActionPreference = "Stop"
$app = Join-Path (Split-Path -Parent $PSScriptRoot) "app"
if (-not (Test-Path (Join-Path $app "package.json"))) { throw "No encuentro app\package.json junto a tools\." }

$ocupado = Get-NetTCPConnection -LocalPort $Puerto -State Listen -ErrorAction SilentlyContinue
if ($ocupado) { throw "El puerto $Puerto ya está en uso. Cerrá la otra vista o usá -Puerto 3001." }

Push-Location $app
try {
  if (-not (Test-Path "node_modules")) {
    Write-Host "Primera vez en esta carpeta: instalando lo que necesita la app (tarda unos minutos)..."
    & npm.cmd ci
    if ($LASTEXITCODE -ne 0) { throw "npm ci falló." }
  }
  if ($Real) {
    if (-not (Test-Path ".env")) { throw "Para -Real falta app\.env (copiá app\.env.example y completalo)." }
    Remove-Item Env:EXPO_PUBLIC_DEMO -ErrorAction SilentlyContinue
    Write-Host "Base REAL: entrás con tu usuario y clave."
  } else {
    $env:EXPO_PUBLIC_DEMO = "1"
    Write-Host "Datos de ejemplo (DEMO)."
  }
  $rama = (git rev-parse --abbrev-ref HEAD)
  Write-Host "Rama: $rama  ->  abrí http://localhost:$Puerto  (Ctrl+C para apagar)"
  $env:BROWSER = "none"
  & npx.cmd expo start --web --port $Puerto
} finally {
  Pop-Location
}
