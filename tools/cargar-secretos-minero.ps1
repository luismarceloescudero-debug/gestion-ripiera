# Carga el usuario y la clave de Mineria SIN que nadie mas los vea (ni Claude, ni el chat, ni git).
# Uso (en PowerShell, desde cualquier carpeta):   .\tools\cargar-secretos-minero.ps1            solo usuario y clave
#                                                 .\tools\cargar-secretos-minero.ps1 -ConBase   ademas la base (para que GitHub guarde las guias solo)
# Hace dos cosas: 1) los guarda como secretos de GitHub del repo; 2) los guarda en privado\guias.env (carpeta fuera de git) para correr en tu PC.
param(
  [switch]$ConBase,
  [string]$Repo = "luismarceloescudero-debug/gestion-ripiera",
  [string]$Raiz = "C:\Users\Usuario\Desktop\ESCRITORIO\NO TOCAR\gestion-ripiera"
)
$ErrorActionPreference = "Stop"

$email = Read-Host "Usuario (email) de transporteminero.mendoza.gov.ar"
$segura = Read-Host "Clave (no se ve mientras escribis)" -AsSecureString
$clave = [Runtime.InteropServices.Marshal]::PtrToStringBSTR([Runtime.InteropServices.Marshal]::SecureStringToBSTR($segura))
if (-not $email -or -not $clave) { throw "Falta el usuario o la clave." }

# 1) Secretos de GitHub (se mandan por entrada estandar: no quedan en el historial ni en la lista de procesos).
$email | gh secret set GUIAS_EMAIL -R $Repo
$clave | gh secret set GUIAS_PASSWORD -R $Repo

# 2) Archivo local fuera de git (privado\ esta en .gitignore), sin BOM.
$carpeta = Join-Path $Raiz "privado"
New-Item -ItemType Directory -Force $carpeta | Out-Null
$utf8 = New-Object System.Text.UTF8Encoding($false)
[IO.File]::WriteAllText((Join-Path $carpeta "guias.env"), "GUIAS_EMAIL=$email`nGUIAS_PASSWORD=$clave`n", $utf8)

# 3) Opcional: la direccion de la base, copiada del .env que ya tenes (no se muestra).
if ($ConBase) {
  $linea = Select-String -Path (Join-Path $Raiz ".env") -Pattern "^DATABASE_URL=(.+)$" | Select-Object -First 1
  if (-not $linea) { throw "No encontre DATABASE_URL en el .env." }
  $linea.Matches[0].Groups[1].Value.Trim() | gh secret set DATABASE_URL -R $Repo
}

$clave = $null; $segura.Dispose()
Write-Host "Listo. Secretos cargados en ${Repo}:" -ForegroundColor Green
gh secret list -R $Repo
