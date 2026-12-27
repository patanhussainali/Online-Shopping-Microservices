#requires -Version 5.1
<#
Run the complete backend in this terminal. Ctrl+C closes the Windows job
containing only this invocation's Maven and Java processes.
Use -Stop from another terminal to request the same shutdown.
Docker containers and volumes are left running.
#>
[CmdletBinding()]
param(
    [switch]$Stop,
    [ValidateRange(10, 3600)][int]$StartupTimeoutSeconds = 180,
    [ValidateRange(10, 3600)][int]$DatabaseTimeoutSeconds = 240
)
$ErrorActionPreference = 'Stop'
$root = [IO.Path]::GetFullPath($PSScriptRoot).TrimEnd('\')
$originalEnvironment = @{}
$services = @(
    @{ Name='Discovery Server'; Key='discovery-server'; RepoOption=$true },
    @{ Name='User Service'; Key='user-service'; Prefix='USER'; User='userapp'; Url='jdbc:mysql://localhost:3306/userdb'; Compose='docker-compose.yml'; DbService='user-db'; RepoOption=$false },
    @{ Name='Product Service'; Key='product-service'; Prefix='PRODUCT'; User='productapp'; Url='jdbc:mysql://localhost:3307/productdb'; Compose='docker-compose.yml'; DbService='product-db'; RepoOption=$false },
    @{ Name='Order Service'; Key='order-service'; Prefix='ORDER'; User='orderapp'; Url='jdbc:mysql://localhost:3309/orderdb'; Compose='docker-compose.yml'; DbService='order-db'; RepoOption=$true },
    @{ Name='Payment Service'; Key='payment-service'; Prefix='PAYMENT'; User='paymentapp'; Url='jdbc:mysql://localhost:3310/paymentdb'; Compose='docker-compose.yml'; DbService='payment-db'; RepoOption=$true },
    @{ Name='API Gateway'; Key='api-gateway'; RepoOption=$true }
)

function Get-ProjectHash {
    $sha = [Security.Cryptography.SHA256]::Create()
    try { return ([BitConverter]::ToString($sha.ComputeHash([Text.Encoding]::UTF8.GetBytes($root.ToLowerInvariant())))).Replace('-','') }
    finally { $sha.Dispose() }
}
function Set-LocalEnvironment([string]$Name, [string]$Value) {
    if (-not $originalEnvironment.ContainsKey($Name)) {
        $originalEnvironment[$Name] = [Environment]::GetEnvironmentVariable($Name, 'Process')
    }
    [Environment]::SetEnvironmentVariable($Name, $Value, 'Process')
}
function Read-LocalEnvironment {
    $file = Join-Path $root '.env'
    if (-not (Test-Path -LiteralPath $file -PathType Leaf)) {
        Write-Warning 'Root .env is missing. Existing environment variables and defaults will be used.'
        return
    }
    foreach ($line in [IO.File]::ReadAllLines($file)) {
        if ($line -match '^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$') {
            $key = $Matches[1]; $value = $Matches[2]
            if ($value.Length -ge 2 -and (($value.StartsWith('"') -and $value.EndsWith('"')) -or ($value.StartsWith("'") -and $value.EndsWith("'")))) {
                $value = $value.Substring(1, $value.Length - 2)
            }
            if ($null -eq [Environment]::GetEnvironmentVariable($key, 'Process')) {
                Set-LocalEnvironment $key $value
            }
        }
    }
}
function Set-Default([string]$Name, [string]$Value) {
    if ([string]::IsNullOrEmpty([Environment]::GetEnvironmentVariable($Name, 'Process'))) {
        Set-LocalEnvironment $Name $Value
    }
}
function Initialize-DatabaseEnvironment {
    foreach ($svc in $services) {
        if (-not $svc.Prefix) { continue }
        $prefix = $svc.Prefix
        $user = $svc.User
        if ($prefix -eq 'PRODUCT' -and $env:PRODUCT_DB_USER) { $user = $env:PRODUCT_DB_USER }
        Set-Default ($prefix + '_DB_USERNAME') $user
        Set-Default ($prefix + '_DB_URL') $svc.Url
        foreach ($suffix in @('_DB_PASSWORD','_DB_ROOT_PASSWORD')) {
            $key = $prefix + $suffix
            if ([string]::IsNullOrEmpty([Environment]::GetEnvironmentVariable($key, 'Process'))) {
                $kind = 'application'
                if ($suffix -eq '_DB_ROOT_PASSWORD') { $kind = 'root' }
                $secret = Read-Host ($svc.Name + ' MySQL ' + $kind + ' password') -AsSecureString
                $value = (New-Object System.Net.NetworkCredential('', $secret)).Password
                if ([string]::IsNullOrEmpty($value)) { throw ('Missing required variable ' + $key + '.') }
                Set-LocalEnvironment $key $value
                $value = $null; $secret = $null
            }
        }
    }
}
function Read-ServiceConfiguration {
    foreach ($svc in $services) {
        $svc.Dir = Join-Path (Join-Path $root 'backend') $svc.Key
        $config = Join-Path $svc.Dir 'src\main\resources\application.properties'
        if ($svc.Key -eq 'api-gateway') { $config = Join-Path $svc.Dir 'src\main\resources\application.yml' }
        foreach ($path in @((Join-Path $svc.Dir 'pom.xml'), $config)) {
            if (-not (Test-Path -LiteralPath $path -PathType Leaf)) { throw ('Missing file: ' + $path) }
        }
        $content = [IO.File]::ReadAllText($config)
        $pattern = '(?m)^\s*server\.port\s*=\s*(\d+)\s*$'
        if ($svc.Key -eq 'api-gateway') { $pattern = '(?m)^server:\s*\r?\n\s+port:\s*(\d+)\s*$' }
        if ($content -notmatch $pattern) { throw ('Cannot determine port from ' + $config) }
        $svc.Port = [int]$Matches[1]
        $svc.Health = 'http://localhost:' + $svc.Port + '/actuator/health'
        if ($svc.Compose) {
            $svc.ComposePath = Join-Path $root $svc.Compose
            if (-not (Test-Path -LiteralPath $svc.ComposePath -PathType Leaf)) { throw ('Missing Compose file: ' + $svc.Compose) }
            $compose = [IO.File]::ReadAllText($svc.ComposePath)
            $section = [regex]::Match($compose, ('(?ms)^  ' + [regex]::Escape($svc.DbService) + ':[^\S\r\n]*\r?\n(.*?)(?=^  [A-Za-z0-9_-]+:|^\S|\z)'))
            if (-not $section.Success -or $section.Groups[1].Value -notmatch '127\.0\.0\.1:(\d+):3306') { throw ('Cannot determine database port: ' + $svc.DbService) }
            $svc.DbPort = [int]$Matches[1]
        }
    }
}
function Test-DatabaseUrls {
    foreach ($svc in $services) {
        if (-not $svc.Prefix) { continue }
        $key = $svc.Prefix + '_DB_URL'
        $url = [Environment]::GetEnvironmentVariable($key, 'Process')
        if ($url -match '^jdbc:mysql://(?:localhost|127\.0\.0\.1):(\d+)(?:/|$)' -and [int]$Matches[1] -ne $svc.DbPort) {
            throw ($key + ' must use the Compose host port ' + $svc.DbPort + ' for the local database.')
        }
    }
}
function Require-Executable([string]$Name) {
    $command = Get-Command $Name -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
    if (-not $command) { throw ('Required executable not found: ' + $Name) }
    return $command.Source
}
function Invoke-Docker([string[]]$Arguments) {
    $ErrorActionPreference = 'Continue'
    $output = @(& $docker @Arguments 2>&1)
    return @{ Code=$LASTEXITCODE; Output=$output }
}
function Ensure-Database($Svc) {
    $base = @('compose','-f',$Svc.ComposePath)
    $result = Invoke-Docker ($base + @('ps','--all','--quiet',$Svc.DbService))
    if ($result.Code -ne 0) { throw ('Cannot inspect ' + $Svc.DbService + '.') }
    $ids = @($result.Output | ForEach-Object { ([string]$_).Trim() } | Where-Object { $_ -match '^[a-fA-F0-9]{12,64}$' })
    $running = $false
    if ($ids.Count -eq 1) {
        $inspect = Invoke-Docker @('inspect','--format','{{.State.Status}}',$ids[0])
        $running = $inspect.Code -eq 0 -and ([string]$inspect.Output[0]).Trim() -eq 'running'
    }
    if (-not $running) {
        Write-Host ('Starting database ' + $Svc.DbService + '...')
        $result = Invoke-Docker ($base + @('up','-d','--no-recreate','--wait','--wait-timeout',[string]$DatabaseTimeoutSeconds,$Svc.DbService))
        if ($result.Code -ne 0) { throw ('Compose startup failed for ' + $Svc.DbService + '. Inspect its Compose logs locally.') }
        $result = Invoke-Docker ($base + @('ps','--all','--quiet',$Svc.DbService))
        $ids = @($result.Output | ForEach-Object { ([string]$_).Trim() } | Where-Object { $_ -match '^[a-fA-F0-9]{12,64}$' })
    }
    if ($ids.Count -ne 1) { throw ('Expected one container for ' + $Svc.DbService + '.') }
    $deadline = (Get-Date).AddSeconds($DatabaseTimeoutSeconds)
    do {
        $result = Invoke-Docker @('inspect','--format','{{.State.Status}}|{{if .State.Health}}{{.State.Health.Status}}{{else}}none{{end}}',$ids[0])
        if ($result.Code -ne 0) { throw ('Cannot inspect ' + $Svc.DbService + '.') }
        $health = ([string]$result.Output[0]).Trim()
        if ($health -eq 'running|healthy') { Write-Host ($Svc.DbService + ' is healthy.'); return }
        if ($health -match '^(exited|dead)\|' -or $health -eq 'running|none') { throw ($Svc.DbService + ' is not healthy: ' + $health) }
        if ($stopEvent.WaitOne(0)) { throw (New-Object OperationCanceledException) }
        Start-Sleep -Seconds 2
    } while ((Get-Date) -lt $deadline)
    throw ('Database readiness timeout: ' + $Svc.DbService)
}

# A Windows job owns the process tree. Closing its handle terminates only
# processes assigned to this job, including Maven's child JVMs.
if (-not ('KingmixTerminalJob' -as [type])) {
Add-Type -TypeDefinition @"
using System;
using System.ComponentModel;
using System.Runtime.InteropServices;
using System.Text;

public sealed class KingmixTerminalJob : IDisposable {
    [StructLayout(LayoutKind.Sequential)] struct Basic {
        public long PerProcessUserTimeLimit, PerJobUserTimeLimit;
        public uint LimitFlags;
        public UIntPtr MinimumWorkingSetSize, MaximumWorkingSetSize;
        public uint ActiveProcessLimit;
        public UIntPtr Affinity;
        public uint PriorityClass, SchedulingClass;
    }
    [StructLayout(LayoutKind.Sequential)] struct Io {
        public ulong ReadOperationCount, WriteOperationCount, OtherOperationCount;
        public ulong ReadTransferCount, WriteTransferCount, OtherTransferCount;
    }
    [StructLayout(LayoutKind.Sequential)] struct Extended {
        public Basic BasicLimitInformation;
        public Io IoInfo;
        public UIntPtr ProcessMemoryLimit, JobMemoryLimit, PeakProcessMemoryUsed, PeakJobMemoryUsed;
    }
    [StructLayout(LayoutKind.Sequential)] struct Security {
        public int Length;
        public IntPtr Descriptor;
        [MarshalAs(UnmanagedType.Bool)] public bool Inherit;
    }
    [StructLayout(LayoutKind.Sequential, CharSet=CharSet.Unicode)] struct Startup {
        public int cb;
        public string Reserved, Desktop, Title;
        public uint X, Y, XSize, YSize, XCountChars, YCountChars, FillAttribute, Flags;
        public ushort ShowWindow, ReservedSize;
        public IntPtr ReservedBytes, StdInput, StdOutput, StdError;
    }
    [StructLayout(LayoutKind.Sequential)] struct ProcessInfo {
        public IntPtr Process, Thread;
        public uint ProcessId, ThreadId;
    }
    [DllImport("kernel32.dll", SetLastError=true, CharSet=CharSet.Unicode)]
    static extern IntPtr CreateJobObject(IntPtr attributes, string name);
    [DllImport("kernel32.dll", SetLastError=true)]
    static extern bool SetInformationJobObject(IntPtr job, int kind, IntPtr data, uint size);
    [DllImport("kernel32.dll", SetLastError=true)]
    static extern bool AssignProcessToJobObject(IntPtr job, IntPtr process);
    [DllImport("kernel32.dll", SetLastError=true, CharSet=CharSet.Unicode)]
    static extern IntPtr CreateFile(string name, uint access, uint share, ref Security security, uint creation, uint flags, IntPtr template);
    [DllImport("kernel32.dll", SetLastError=true, CharSet=CharSet.Unicode)]
    static extern bool CreateProcess(string app, StringBuilder command, IntPtr processAttributes, IntPtr threadAttributes,
        bool inherit, uint flags, IntPtr environment, string directory, ref Startup startup, out ProcessInfo process);
    [DllImport("kernel32.dll", SetLastError=true)] static extern uint ResumeThread(IntPtr thread);
    [DllImport("kernel32.dll", SetLastError=true)] static extern bool TerminateProcess(IntPtr process, uint code);
    [DllImport("kernel32.dll", SetLastError=true)] static extern uint WaitForSingleObject(IntPtr handle, uint milliseconds);
    [DllImport("kernel32.dll", SetLastError=true)] static extern bool GetExitCodeProcess(IntPtr process, out uint code);
    [DllImport("kernel32.dll", SetLastError=true)] static extern bool CloseHandle(IntPtr handle);
    static readonly IntPtr Invalid = new IntPtr(-1);
    IntPtr job;
    public KingmixTerminalJob() {
        job = CreateJobObject(IntPtr.Zero, null);
        if (job == IntPtr.Zero) throw new Win32Exception();
        Extended limits = new Extended();
        limits.BasicLimitInformation.LimitFlags = 0x2000; // kill on job close
        int size = Marshal.SizeOf(typeof(Extended));
        IntPtr data = Marshal.AllocHGlobal(size);
        try {
            Marshal.StructureToPtr(limits, data, false);
            if (!SetInformationJobObject(job, 9, data, (uint)size)) throw new Win32Exception();
        } catch { CloseHandle(job); job = IntPtr.Zero; throw; }
        finally { Marshal.FreeHGlobal(data); }
    }
    public sealed class Child : IDisposable {
        IntPtr handle;
        public uint Id { get; private set; }
        internal Child(IntPtr h, uint id) { handle=h; Id=id; }
        public bool Exited { get { return WaitForSingleObject(handle, 0) == 0; } }
        public uint ExitCode { get { uint code; if (!GetExitCodeProcess(handle, out code)) throw new Win32Exception(); return code; } }
        public void Wait() { WaitForSingleObject(handle, 10000); }
        public void Dispose() { if (handle != IntPtr.Zero) { CloseHandle(handle); handle=IntPtr.Zero; } }
    }
    public Child Start(string exe, string arguments, string directory, string log) {
        Security sa = new Security();
        sa.Length = Marshal.SizeOf(typeof(Security)); sa.Inherit=true;
        IntPtr output = CreateFile(log, 0x40000000, 7, ref sa, 2, 0x80, IntPtr.Zero);
        if (output == Invalid) throw new Win32Exception();
        IntPtr input = CreateFile("NUL", 0x80000000, 3, ref sa, 3, 0x80, IntPtr.Zero);
        if (input == Invalid) { CloseHandle(output); throw new Win32Exception(); }
        ProcessInfo pi = new ProcessInfo();
        try {
            Startup si = new Startup();
            si.cb=Marshal.SizeOf(typeof(Startup)); si.Flags=0x100;
            si.StdInput=input; si.StdOutput=output; si.StdError=output;
            StringBuilder command = new StringBuilder("\"" + exe + "\" " + arguments);
            // Assign while suspended, before Maven can create any children.
            if (!CreateProcess(exe, command, IntPtr.Zero, IntPtr.Zero, true, 0x08000004, IntPtr.Zero, directory, ref si, out pi))
                throw new Win32Exception();
            if (!AssignProcessToJobObject(job, pi.Process)) throw new Win32Exception();
            if (ResumeThread(pi.Thread) == 0xffffffff) throw new Win32Exception();
            Child child = new Child(pi.Process, pi.ProcessId);
            pi.Process=IntPtr.Zero;
            return child;
        } catch {
            if (pi.Process != IntPtr.Zero) TerminateProcess(pi.Process, 1);
            throw;
        } finally {
            if (pi.Thread != IntPtr.Zero) CloseHandle(pi.Thread);
            if (pi.Process != IntPtr.Zero) CloseHandle(pi.Process);
            CloseHandle(input); CloseHandle(output);
        }
    }
    public void Dispose() {
        if (job != IntPtr.Zero) { CloseHandle(job); job=IntPtr.Zero; }
    }
}
"@
}
function Quote-Literal([string]$Text) { return "'" + $Text.Replace("'","''") + "'" }
function Start-ServiceProcess($Svc) {
    $lines = @(('$ErrorActionPreference = ' + "'Stop'"), 'try {', '$mavenArgs = @()')
    if ($Svc.RepoOption) { $lines += 'if ($env:MAVEN_REPO_LOCAL) { $mavenArgs += "-Dmaven.repo.local=$env:MAVEN_REPO_LOCAL" }' }
    $lines += @(
        ('& ' + (Quote-Literal $maven) + ' @mavenArgs spring-boot:run'),
        'exit $LASTEXITCODE',
        '} catch { [Console]::Error.WriteLine("Maven launch failed."); exit 1 }'
    )
    $encoded = [Convert]::ToBase64String([Text.Encoding]::Unicode.GetBytes(($lines -join [char]10)))
    $Svc.Log = Join-Path $logDir ($Svc.Key + '.log')
    $Svc.Process = $job.Start($powerShell, ('-NoProfile -NonInteractive -EncodedCommand ' + $encoded), $Svc.Dir, $Svc.Log)
}
function Show-LogTail($Svc) {
    if (-not $Svc.Log -or -not (Test-Path -LiteralPath $Svc.Log)) { return }
    [Console]::WriteLine('Last lines of ' + $Svc.Log + ':')
    foreach ($line in Get-Content -LiteralPath $Svc.Log -Tail 30 -ErrorAction SilentlyContinue) {
        $safe = [string]$line
        foreach ($item in [Environment]::GetEnvironmentVariables('Process').GetEnumerator()) {
            if ($item.Key -match '(?i)password|passwd|token|secret|api_key' -and -not [string]::IsNullOrEmpty([string]$item.Value)) {
                $safe = $safe.Replace([string]$item.Value, '[redacted]')
            }
        }
        $safe = $safe -replace '(?i)(password|passwd|token|secret)\s*[:=]\s*\S+', '$1=[redacted]'
        [Console]::WriteLine($safe)
    }
}
function Wait-ServiceReady($Svc) {
    Write-Host ('Waiting for ' + $Svc.Name + ' readiness...')
    $deadline = (Get-Date).AddSeconds($StartupTimeoutSeconds)
    do {
        if ($stopEvent.WaitOne(0)) { throw (New-Object OperationCanceledException) }
        if ($Svc.Process.Exited) { throw ($Svc.Name + ' exited with code ' + $Svc.Process.ExitCode + '.') }
        try {
            $health = Invoke-RestMethod -Uri $Svc.Health -TimeoutSec 3 -UseBasicParsing
            if ($health.status -eq 'UP' -and -not $Svc.Process.Exited) { return }
        } catch { }
        Start-Sleep -Seconds 2
    } while ((Get-Date) -lt $deadline)
    throw ($Svc.Name + ' readiness timeout on port ' + $Svc.Port + '.')
}
function Wait-EurekaRegistration {
    $expected = @($services | Select-Object -Skip 1 | ForEach-Object { $_.Key.ToUpperInvariant() })
    $deadline = (Get-Date).AddSeconds($StartupTimeoutSeconds)
    $url = 'http://localhost:' + $services[0].Port + '/eureka/apps'
    do {
        if ($stopEvent.WaitOne(0)) { throw (New-Object OperationCanceledException) }
        foreach ($svc in $services) {
            if ($svc.Process -and $svc.Process.Exited) { throw ($svc.Name + ' exited during Eureka registration.') }
        }
        $up = @()
        try {
            $registry = Invoke-RestMethod -Uri $url -Headers @{Accept='application/json'} -TimeoutSec 4 -UseBasicParsing
            foreach ($app in @($registry.applications.application)) {
                if (@($app.instance | Where-Object { $_.status -eq 'UP' }).Count) { $up += [string]$app.name }
            }
        } catch { }
        $missing = @($expected | Where-Object { $_ -notin $up })
        if (-not $missing.Count) { Write-Host 'All five Eureka clients are registered and UP.'; return }
        Start-Sleep -Seconds 3
    } while ((Get-Date) -lt $deadline)
    throw ('Eureka registration timeout. Missing: ' + ($missing -join ', '))
}
function Show-Status {
    Write-Host ''
    Write-Host 'KINGMIX BACKEND'
    foreach ($svc in $services) { Write-Host ('{0,-20} {1,-8} {2}' -f $svc.Name, $svc.Port, $svc.Status) }
    Write-Host ''
}
$hash = Get-ProjectHash
$mutexName = 'Local\KingmixTerminal-' + $hash
$eventName = 'Local\KingmixStop-' + $hash
$mutex = $null; $locked = $false; $stopEvent = $null; $job = $null; $exitCode = 0
$active = $null
try {
    if ($Stop) {
        try { $signal = [Threading.EventWaitHandle]::OpenExisting($eventName) }
        catch [Threading.WaitHandleCannotBeOpenedException] { Write-Host 'No terminal-owned Kingmix session is running.'; return }
        try { $null = $signal.Set(); Write-Host 'Stop requested. The owning terminal will shut down its services.' }
        finally { $signal.Dispose() }
        return
    }
    $mutex = New-Object Threading.Mutex($false, $mutexName)
    try { $locked = $mutex.WaitOne(0) } catch [Threading.AbandonedMutexException] { $locked = $true }
    if (-not $locked) { throw 'Another Kingmix terminal session is already running.' }
    $stopEvent = New-Object Threading.EventWaitHandle($false, [Threading.EventResetMode]::ManualReset, $eventName)
    $null = $stopEvent.Reset()
    Read-ServiceConfiguration
    Read-LocalEnvironment
    Initialize-DatabaseEnvironment
    Test-DatabaseUrls
    $powerShell = Require-Executable 'powershell.exe'
    $maven = Require-Executable 'mvn.cmd'
    $null = Require-Executable 'java.exe'
    $docker = Require-Executable 'docker.exe'
    $check = Invoke-Docker @('info','--format','{{.ServerVersion}}')
    if ($check.Code -ne 0) { throw 'Docker is unavailable. Start Docker Desktop and retry.' }
    foreach ($svc in $services) {
        $listeners = @(Get-NetTCPConnection -State Listen -LocalPort $svc.Port -ErrorAction SilentlyContinue)
        if ($listeners.Count) { throw ($svc.Name + ' port ' + $svc.Port + ' is already in use. No process was stopped.') }
        $svc.Status = 'NOT STARTED'
    }
    $logDir = Join-Path (Join-Path $root 'logs') ((Get-Date -Format 'yyyyMMdd-HHmmss') + '-' + [guid]::NewGuid().ToString('N').Substring(0,8))
    $null = New-Item -ItemType Directory -Path $logDir -Force
    Write-Host ('Service logs: ' + $logDir)
    $job = New-Object KingmixTerminalJob
    Push-Location -LiteralPath $root
    try {
        foreach ($svc in $services) {
            $active = $svc
            if ($stopEvent.WaitOne(0)) { throw (New-Object OperationCanceledException) }
            if ($svc.Compose) { Ensure-Database $svc }
            Write-Host ('Starting ' + $svc.Name + '...')
            $svc.Status = 'STARTING'
            Start-ServiceProcess $svc
            Wait-ServiceReady $svc
            $svc.Status = 'READY'
            Write-Host ($svc.Name + ' is READY.')
        }
        $active = $null
        Wait-EurekaRegistration
        Show-Status
        Write-Host 'Backend is running in this terminal. Press Ctrl+C to stop all six services.'
        while (-not $stopEvent.WaitOne(1000)) {
            foreach ($svc in $services) {
                if ($svc.Process.Exited) { $active = $svc; throw ($svc.Name + ' exited with code ' + $svc.Process.ExitCode + '.') }
            }
        }
        Write-Host 'Stop requested.'
    } finally { Pop-Location }
} catch {
    if ($stopEvent -and $stopEvent.WaitOne(0)) {
        Write-Host 'Stop requested.'
    } else {
        $exitCode = 1
        if ($active) { $active.Status = 'FAILED'; Show-LogTail $active }
        Write-Error -Message $_.Exception.Message -ErrorAction Continue
        if ($services[0].Port) { Show-Status }
        if (-not $active -and $logDir) {
            foreach ($svc in $services) { Show-LogTail $svc }
        }
    }
} finally {
    if ($job) {
        $job.Dispose()
        foreach ($svc in $services) {
            if ($svc.Process) { $svc.Process.Wait(); $svc.Process.Dispose() }
        }
        Write-Host 'Kingmix-owned processes stopped. Docker was left running.'
    }
    if ($stopEvent) { $stopEvent.Dispose() }
    if ($locked -and $mutex) { $mutex.ReleaseMutex() }
    if ($mutex) { $mutex.Dispose() }
    foreach ($key in $originalEnvironment.Keys) {
        [Environment]::SetEnvironmentVariable($key, $originalEnvironment[$key], 'Process')
    }
    $originalEnvironment.Clear()
}
exit $exitCode

