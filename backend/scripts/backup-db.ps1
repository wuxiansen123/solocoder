$DB_HOST = $env:DB_HOST ?? "localhost"
$DB_PORT = $env:DB_PORT ?? "3306"
$DB_USER = $env:DB_USER ?? "root"
$DB_PASSWORD = $env:DB_PASSWORD ?? ""
$DB_NAME = $env:DB_NAME ?? "medical_appointment"
$BACKUP_DIR = $env:BACKUP_DIR ?? "./backups"
$BACKUP_RETENTION_DAYS = [int]($env:BACKUP_RETENTION_DAYS ?? "30")

$TIMESTAMP = Get-Date -Format "yyyyMMdd_HHmmss"
$BACKUP_FILE = Join-Path $BACKUP_DIR "backup_${DB_NAME}_${TIMESTAMP}.sql.gz"

New-Item -ItemType Directory -Force -Path $BACKUP_DIR | Out-Null

Write-Host "[$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')] Starting database backup..."
Write-Host "Database: $DB_NAME"
Write-Host "Host: ${DB_HOST}:${DB_PORT}"
Write-Host "Backup file: $BACKUP_FILE"

$mysqldumpArgs = @(
    "--host=$DB_HOST",
    "--port=$DB_PORT",
    "--user=$DB_USER",
    "--single-transaction",
    "--quick",
    "--lock-tables=false",
    "--routines",
    "--triggers",
    "--events"
)

if ($DB_PASSWORD) {
    $env:MYSQL_PWD = $DB_PASSWORD
}

$tempFile = Join-Path $BACKUP_DIR "temp_backup_$TIMESTAMP.sql"

try {
    & mysqldump @mysqldumpArgs $DB_NAME > $tempFile
    
    if ($LASTEXITCODE -ne 0) {
        throw "mysqldump failed with exit code $LASTEXITCODE"
    }
    
    $compressArgs = @{
        Path = $tempFile
        DestinationPath = $BACKUP_FILE
        CompressionLevel = "Optimal"
    }
    Compress-Archive @compressArgs -Force
    
    Remove-Item $tempFile -Force
    
    $BACKUP_SIZE = (Get-Item $BACKUP_FILE).Length / 1MB
    Write-Host "[$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')] Backup completed successfully"
    Write-Host "Backup size: $([math]::Round($BACKUP_SIZE, 2)) MB"
    
    $cutoffDate = (Get-Date).AddDays(-$BACKUP_RETENTION_DAYS)
    Write-Host "[$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')] Cleaning old backups (older than $BACKUP_RETENTION_DAYS days)..."
    
    Get-ChildItem $BACKUP_DIR -Filter "backup_${DB_NAME}_*.sql.gz" | 
        Where-Object { $_.LastWriteTime -lt $cutoffDate } | 
        Remove-Item -Force
    
    Write-Host "[$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')] Cleanup completed"
    Write-Host "[$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')] Database backup process finished successfully"
    
} catch {
    Write-Error "Backup failed: $_"
    if (Test-Path $tempFile) {
        Remove-Item $tempFile -Force
    }
    exit 1
}
