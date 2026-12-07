<#
.SYNOPSIS
    Empaqueta de forma reproducible el despliegue de producción Linux de Los Andes de América.
.DESCRIPTION
    Extrae el código versionado limpio mediante `git archive` (excluyendo .git, secretos,
    archivos .env, respaldos y evidencias), compila imágenes Docker para linux/amd64 o
    linux/arm64, exporta imágenes comprimidas .tar.gz, incluye Compose, Nginx, systemd,
    migraciones y scripts operativos, y genera el paquete final tar.gz + archivo .sha256.
.PARAMETER GitRef
    Tag, rama o SHA de commit a empaquetar (por defecto: canvas-v11-hal078.2).
.PARAMETER TargetArch
    Arquitectura Linux objetivo: amd64 o arm64 (por defecto: amd64).
.PARAMETER OutputDir
    Directorio de salida para el paquete generado (por defecto: .\build-deploy).
.PARAMETER NextPublicApiUrl
    Valor de compilación NEXT_PUBLIC_API_URL para Next.js (por defecto: /api/v1).
.PARAMETER SkipDockerBuild
    Omite la compilación/exportación de imágenes Docker (útil para validar estructura).
#>
[CmdletBinding()]
param(
    [string]$GitRef = 'canvas-v11-hal078.2',
    [ValidateSet('amd64', 'arm64')]
    [string]$TargetArch = 'amd64',
    [string]$OutputDir = '.\build-deploy',
    [string]$NextPublicApiUrl = '/api/v1',
    [switch]$SkipDockerBuild
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

function Escribir-Info {
    param([string]$Mensaje)
    $ts = Get-Date -Format 'yyyy-MM-dd HH:mm:ss'
    Write-Host "[$ts] [INFO]  $Mensaje"
}

function Escribir-Aviso {
    param([string]$Mensaje)
    $ts = Get-Date -Format 'yyyy-MM-dd HH:mm:ss'
    Write-Warning "[$ts] [WARN]  $Mensaje"
}

function Escribir-TextoSinBomLf {
    param(
        [string]$Ruta,
        [string]$Contenido
    )
    $utf8SinBom = New-Object System.Text.UTF8Encoding($false)
    $normalizado = $Contenido.Replace("`r`n", "`n")
    [System.IO.File]::WriteAllText($Ruta, $normalizado, $utf8SinBom)
}

function Convertir-ArchivoALf {
    param([string]$Ruta)
    $utf8SinBom = New-Object System.Text.UTF8Encoding($false)
    $texto = [System.IO.File]::ReadAllText($Ruta, [System.Text.Encoding]::UTF8)
    $normalizado = $texto.Replace("`r`n", "`n")
    [System.IO.File]::WriteAllText($Ruta, $normalizado, $utf8SinBom)
}

function Comprimir-ArchivoGzip {
    param(
        [string]$OrigenTar,
        [string]$DestinoTarGz
    )
    $entrada = [System.IO.File]::OpenRead($OrigenTar)
    try {
        $salida = [System.IO.File]::Create($DestinoTarGz)
        try {
            $gzip = New-Object System.IO.Compression.GZipStream($salida, [System.IO.Compression.CompressionLevel]::Optimal)
            try {
                $entrada.CopyTo($gzip)
            } finally {
                $gzip.Dispose()
            }
        } finally {
            $salida.Dispose()
        }
    } finally {
        $entrada.Dispose()
    }
}

function Verificar-Comando {
    param([string]$Nombre)
    if (-not (Get-Command $Nombre -ErrorAction SilentlyContinue)) {
        throw "No se encontró el comando requerido '$Nombre' en PATH."
    }
}

function Invocar-Externo {
    param(
        [string]$Comando,
        [string[]]$Argumentos
    )
    & $Comando @Argumentos
    if ($LASTEXITCODE -ne 0) {
        throw "El comando '$Comando $($Argumentos -join ' ')' finalizó con código $LASTEXITCODE."
    }
}

# Verificar prerrequisitos básicos
Verificar-Comando 'git'
Verificar-Comando 'tar'
if (-not $SkipDockerBuild) {
    Verificar-Comando 'docker'
}

$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$repoRoot = (git -C $scriptDir rev-parse --show-toplevel).Trim()
if ($LASTEXITCODE -ne 0 -or [string]::IsNullOrWhiteSpace($repoRoot)) {
    throw "No fue posible determinar la raíz del repositorio Git."
}

$commitSha = (git -C $repoRoot rev-parse --verify "$GitRef^{commit}" 2>$null)
if ($LASTEXITCODE -ne 0 -or [string]::IsNullOrWhiteSpace($commitSha)) {
    throw "La referencia Git '$GitRef' no existe en el repositorio."
}
$commitSha = $commitSha.Trim()

$refSanitizada = $GitRef -replace '[^A-Za-z0-9._-]', '-'
$nombrePaquete = "losandes-$refSanitizada-linux-$TargetArch"

if (-not [System.IO.Path]::IsPathRooted($OutputDir)) {
    $OutputDir = Join-Path (Get-Location).Path $OutputDir
}
New-Item -ItemType Directory -Force -Path $OutputDir | Out-Null
$OutputDir = (Resolve-Path $OutputDir).Path

$stagingRoot = Join-Path ([System.IO.Path]::GetTempPath()) ("losandes-pkg-" + [System.Guid]::NewGuid().ToString('N'))
$stagingSource = Join-Path $stagingRoot 'source'
$stagingPkgRoot = Join-Path $stagingRoot 'package'
$pkgDir = Join-Path $stagingPkgRoot $nombrePaquete

try {
    New-Item -ItemType Directory -Force -Path $stagingSource, $pkgDir | Out-Null

    Escribir-Info "Extrayendo código fuente limpio de '$GitRef' ($commitSha) mediante git archive..."
    $archiveTar = Join-Path $stagingRoot 'repo-archive.tar'
    Invocar-Externo 'git' @('-C', $repoRoot, 'archive', '--format=tar', "--output=$archiveTar", $GitRef)
    Invocar-Externo 'tar' @('-xf', $archiveTar, '-C', $stagingSource)
    Remove-Item -Force $archiveTar

    $apiSource = Join-Path $stagingSource 'gestion-operativa-api'
    $webSource = Join-Path $stagingSource 'gestion-operativa-web'
    $bdSource  = Join-Path $stagingSource 'Base_Datos_Gestion_Operativa_v06'
    if (-not (Test-Path $apiSource) -or -not (Test-Path $webSource) -or -not (Test-Path $bdSource)) {
        throw "La referencia '$GitRef' no contiene la estructura completa (gestion-operativa-api, gestion-operativa-web, Base_Datos_Gestion_Operativa_v06)."
    }

    # Usar deploy/ de la referencia si existe; si es un tag histórico previo, usar deploy/ actual
    $deployInRef = Join-Path $stagingSource 'deploy'
    $deployLocal = Join-Path $repoRoot 'deploy'
    if (Test-Path (Join-Path $deployInRef 'Dockerfile.api')) {
        $deploySource = $deployInRef
        Escribir-Info "Usando archivos de despliegue versionados dentro de '$GitRef'."
    } else {
        $deploySource = $deployLocal
        Escribir-Aviso "La referencia '$GitRef' es previa a deploy/. Se usará deploy/ de la rama actual sobre el código fuente de '$GitRef'."
    }

    $dirImages      = Join-Path $pkgDir 'images'
    $dirNginx       = Join-Path $pkgDir 'configuracion\nginx\snippets'
    $dirSystemd     = Join-Path $pkgDir 'configuracion\systemd'
    $dirMigraciones = Join-Path $pkgDir 'migraciones'
    $dirMigSql      = Join-Path $dirMigraciones 'base-datos\migraciones'
    $dirMigProp     = Join-Path $dirMigraciones 'propuestas_migracion'
    $dirScripts     = Join-Path $pkgDir 'scripts'

    New-Item -ItemType Directory -Force -Path `
        $dirImages, $dirNginx, $dirSystemd, $dirMigSql, $dirMigProp, $dirScripts | Out-Null

    # Compose y plantilla .env.example (normalizados a LF sin BOM)
    Copy-Item (Join-Path $deploySource 'compose.production.yml') (Join-Path $pkgDir 'compose.production.yml')
    Copy-Item (Join-Path $deploySource '.env.example') (Join-Path $pkgDir '.env.example')
    Convertir-ArchivoALf (Join-Path $pkgDir 'compose.production.yml')
    Convertir-ArchivoALf (Join-Path $pkgDir '.env.example')

    # Configuración Nginx y systemd (normalizados a LF sin BOM)
    Copy-Item (Join-Path $deploySource 'nginx\losandes.conf') (Join-Path $pkgDir 'configuracion\nginx\losandes.conf')
    Copy-Item (Join-Path $deploySource 'nginx\snippets\seguridad-losandes.conf') (Join-Path $dirNginx 'seguridad-losandes.conf')
    Convertir-ArchivoALf (Join-Path $pkgDir 'configuracion\nginx\losandes.conf')
    Convertir-ArchivoALf (Join-Path $dirNginx 'seguridad-losandes.conf')

    foreach ($unit in @('losandes-stack.service', 'losandes-backup.service', 'losandes-backup.timer')) {
        $dstUnit = Join-Path $dirSystemd $unit
        Copy-Item (Join-Path $deploySource "systemd\$unit") $dstUnit
        Convertir-ArchivoALf $dstUnit
    }

    # Migraciones y herramientas oficiales de Base_Datos_Gestion_Operativa_v06 (sin alterar bytes SQL/SHA-256)
    Copy-Item (Join-Path $bdSource 'base-datos\migraciones\*.sql') $dirMigSql
    foreach ($archivoBd in @('manifiesto.json', 'configurar-conexiones.sql', 'aplicar-migraciones.py', 'inicializar-administrador.py', 'requisitos-administracion.txt')) {
        Copy-Item (Join-Path $bdSource $archivoBd) (Join-Path $dirMigraciones $archivoBd)
    }
    if (Test-Path (Join-Path $bdSource 'propuestas_migracion')) {
        Copy-Item (Join-Path $bdSource 'propuestas_migracion\*.sql') $dirMigProp
    }

    # Scripts operativos Linux (LF estricto)
    foreach ($sh in @('instalar.sh', 'verificar.sh', 'respaldo.sh', 'restaurar.sh', 'actualizar.sh')) {
        $dstSh = Join-Path $dirScripts $sh
        Copy-Item (Join-Path $deploySource "scripts\$sh") $dstSh
        Convertir-ArchivoALf $dstSh
    }

    # Compilación y exportación de imágenes Docker Linux
    $imagenesManifest = @()
    if ($SkipDockerBuild) {
        Escribir-Aviso "Se omitió la compilación y exportación de imágenes Docker por -SkipDockerBuild."
    } else {
        $imagenApi = "losandes/gestion-operativa-api:$refSanitizada"
        $imagenWeb = "losandes/gestion-operativa-web:$refSanitizada"
        $tarGzApiName = "gestion-operativa-api-$refSanitizada-linux-$TargetArch.tar.gz"
        $tarGzWebName = "gestion-operativa-web-$refSanitizada-linux-$TargetArch.tar.gz"

        $usaBuildx = $false
        & docker buildx version *> $null
        if ($LASTEXITCODE -eq 0) {
            $usaBuildx = $true
        }

        Escribir-Info "Compilando imagen Docker API ($imagenApi) para linux/$TargetArch..."
        if ($usaBuildx) {
            Invocar-Externo 'docker' @(
                'buildx', 'build',
                '--platform', "linux/$TargetArch",
                '-f', (Join-Path $deploySource 'Dockerfile.api'),
                '-t', $imagenApi,
                '--load',
                $apiSource
            )
        } else {
            Invocar-Externo 'docker' @(
                'build',
                '--platform', "linux/$TargetArch",
                '-f', (Join-Path $deploySource 'Dockerfile.api'),
                '-t', $imagenApi,
                $apiSource
            )
        }

        Escribir-Info "Compilando imagen Docker Web ($imagenWeb) para linux/$TargetArch (NEXT_PUBLIC_API_URL=$NextPublicApiUrl)..."
        if ($usaBuildx) {
            Invocar-Externo 'docker' @(
                'buildx', 'build',
                '--platform', "linux/$TargetArch",
                '-f', (Join-Path $deploySource 'Dockerfile.web'),
                '--build-arg', "NEXT_PUBLIC_API_URL=$NextPublicApiUrl",
                '-t', $imagenWeb,
                '--load',
                $webSource
            )
        } else {
            Invocar-Externo 'docker' @(
                'build',
                '--platform', "linux/$TargetArch",
                '-f', (Join-Path $deploySource 'Dockerfile.web'),
                '--build-arg', "NEXT_PUBLIC_API_URL=$NextPublicApiUrl",
                '-t', $imagenWeb,
                $webSource
            )
        }

        $tmpTarApi = Join-Path $stagingRoot 'api-image.tar'
        $tmpTarWeb = Join-Path $stagingRoot 'web-image.tar'

        Escribir-Info "Exportando y comprimiendo imagen API hacia images/$tarGzApiName..."
        Invocar-Externo 'docker' @('save', '-o', $tmpTarApi, $imagenApi)
        Comprimir-ArchivoGzip -OrigenTar $tmpTarApi -DestinoTarGz (Join-Path $dirImages $tarGzApiName)
        Remove-Item -Force $tmpTarApi

        Escribir-Info "Exportando y comprimiendo imagen Web hacia images/$tarGzWebName..."
        Invocar-Externo 'docker' @('save', '-o', $tmpTarWeb, $imagenWeb)
        Comprimir-ArchivoGzip -OrigenTar $tmpTarWeb -DestinoTarGz (Join-Path $dirImages $tarGzWebName)
        Remove-Item -Force $tmpTarWeb

        $imagenesManifest = @(
            @{ name = $imagenApi; file = "images/$tarGzApiName" },
            @{ name = $imagenWeb; file = "images/$tarGzWebName" }
        )
    }

    # Generar manifest.json
    $manifestObj = [ordered]@{
        project             = 'LOSANDES_CONSOLIDADO'
        git_ref             = $GitRef
        image_tag           = $refSanitizada
        commit_sha          = $commitSha
        target_arch         = $TargetArch
        next_public_api_url = $NextPublicApiUrl
        skip_docker_build   = [bool]$SkipDockerBuild
        built_at_utc        = (Get-Date).ToUniversalTime().ToString('yyyy-MM-ddTHH:mm:ssZ')
        built_by            = 'empaquetar.ps1'
        images              = $imagenesManifest
    }
    $manifestJson = ($manifestObj | ConvertTo-Json -Depth 5) + "`n"
    Escribir-TextoSinBomLf -Ruta (Join-Path $pkgDir 'manifest.json') -Contenido $manifestJson

    # Generar SHA256SUMS con rutas POSIX relativas para verificación directa con `sha256sum -c` en Linux
    Escribir-Info "Generando SHA256SUMS interno del paquete..."
    $archivosParaHash = Get-ChildItem -Path $pkgDir -Recurse -File |
        Where-Object { $_.Name -ne 'SHA256SUMS' } |
        Sort-Object FullName

    $lineasHash = New-Object System.Collections.Generic.List[string]
    foreach ($archivo in $archivosParaHash) {
        $hash = (Get-FileHash -Path $archivo.FullName -Algorithm SHA256).Hash.ToLowerInvariant()
        $relPath = $archivo.FullName.Substring($pkgDir.Length + 1).Replace('\', '/')
        $lineasHash.Add("$hash  $relPath")
    }
    $contenidoSha = ($lineasHash -join "`n") + "`n"
    Escribir-TextoSinBomLf -Ruta (Join-Path $pkgDir 'SHA256SUMS') -Contenido $contenidoSha

    # Empaquetar tar.gz final y generar archivo .sha256 externo
    $archivoFinalNombre = "$nombrePaquete.tar.gz"
    $archivoFinalRuta = Join-Path $OutputDir $archivoFinalNombre
    $archivoFinalShaRuta = "$archivoFinalRuta.sha256"

    if (Test-Path $archivoFinalRuta) { Remove-Item -Force $archivoFinalRuta }
    if (Test-Path $archivoFinalShaRuta) { Remove-Item -Force $archivoFinalShaRuta }

    Escribir-Info "Creando paquete comprimido $archivoFinalRuta..."
    Invocar-Externo 'tar' @('-czf', $archivoFinalRuta, '-C', $stagingPkgRoot, $nombrePaquete)

    $hashFinal = (Get-FileHash -Path $archivoFinalRuta -Algorithm SHA256).Hash.ToLowerInvariant()
    Escribir-TextoSinBomLf -Ruta $archivoFinalShaRuta -Contenido "$hashFinal  $archivoFinalNombre`n"

    Escribir-Info "Empaquetado finalizado correctamente:"
    Escribir-Info "  Paquete: $archivoFinalRuta"
    Escribir-Info "  SHA-256: $archivoFinalShaRuta"
} finally {
    if (Test-Path $stagingRoot) {
        Remove-Item -Recurse -Force $stagingRoot -ErrorAction SilentlyContinue
    }
}
