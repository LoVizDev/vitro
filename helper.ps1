# Vitro helper: window z-order, media keys, now-playing info.
# Commands on stdin: "bottom <hwnd>", "key <vk>", "media". ASCII only.
$ErrorActionPreference = 'SilentlyContinue'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

Add-Type @"
using System;
using System.Runtime.InteropServices;
public class VitroW {
  [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr h, IntPtr after, int x, int y, int cx, int cy, uint flags);
  [DllImport("user32.dll")] public static extern void keybd_event(byte vk, byte scan, uint flags, UIntPtr extra);
}
"@

$script:mgr = $null
$script:asTask = $null
function Init-Media {
  Add-Type -AssemblyName System.Runtime.WindowsRuntime
  $script:asTask = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
    $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' })[0]
  [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager,Windows.Media.Control,ContentType=WindowsRuntime] | Out-Null
  $script:mgr = Await ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager]::RequestAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager])
}
function Await($op, $type) {
  $t = $script:asTask.MakeGenericMethod($type).Invoke($null, @($op))
  $t.Wait(3000) | Out-Null
  $t.Result
}
function Get-Session {
  if ($null -eq $script:mgr) { Init-Media }
  $s = $script:mgr.GetCurrentSession()
  if ($null -ne $s) { return $s }
  $all = $script:mgr.GetSessions()
  foreach ($x in $all) { if ([string]$x.GetPlaybackInfo().PlaybackStatus -eq 'Playing') { return $x } }
  foreach ($x in $all) { return $x }
  return $null
}
function Get-Thumb {
  $stage = 'session'
  try {
    $s = Get-Session
    if ($null -eq $s) { return 'ERR pas de session' }
    $stage = 'proprietes'
    $p = Await ($s.TryGetMediaPropertiesAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties])
    if ($null -eq $p.Thumbnail) { return 'ERR le lecteur ne fournit pas de jaquette' }
    $stage = 'ouverture'
    [Windows.Storage.Streams.IRandomAccessStreamWithContentType,Windows.Storage.Streams,ContentType=WindowsRuntime] | Out-Null
    $st = Await ($p.Thumbnail.OpenReadAsync()) ([Windows.Storage.Streams.IRandomAccessStreamWithContentType])
    if ($null -eq $st) { return 'ERR flux vide' }
    # PowerShell voit ce flux comme un objet COM generique : on passe par la reflexion .NET, qui sait le convertir.
    [Windows.Storage.Streams.IInputStream,Windows.Storage.Streams,ContentType=WindowsRuntime] | Out-Null
    [Windows.Storage.Streams.IRandomAccessStream,Windows.Storage.Streams,ContentType=WindowsRuntime] | Out-Null
    $size = 0
    $bytes = $null
    $stage = 'lecture A'
    try {
      $m = [System.IO.WindowsRuntimeStreamExtensions].GetMethod('AsStreamForRead', [Type[]]@([Windows.Storage.Streams.IInputStream]))
      $net = $m.Invoke($null, @($st))
      $ms = New-Object System.IO.MemoryStream
      $net.CopyTo($ms)
      $bytes = $ms.ToArray()
      $ms.Dispose(); $net.Dispose()
    } catch {
      $errA = $_.Exception.Message
      if ($null -ne $_.Exception.InnerException) { $errA = $_.Exception.InnerException.Message }
      $stage = 'lecture B (apres A: ' + $errA + ')'
      [Windows.Storage.Streams.DataReader,Windows.Storage.Streams,ContentType=WindowsRuntime] | Out-Null
      $ras = [Windows.Storage.Streams.IRandomAccessStream]
      $size = [int]$ras.GetProperty('Size').GetValue($st, $null)
      $inp = $ras.GetMethod('GetInputStreamAt').Invoke($st, @([uint64]0))
      $r = [Activator]::CreateInstance([Windows.Storage.Streams.DataReader], @($inp))
      Await ($r.LoadAsync([uint32]$size)) ([uint32]) | Out-Null
      $bytes = New-Object byte[] $size
      $r.ReadBytes($bytes)
    }
    if ($null -eq $bytes -or $bytes.Length -eq 0) { return 'ERR image vide (taille annoncee ' + $size + ')' }
    return [Convert]::ToBase64String($bytes)
  } catch { return 'ERR ' + $stage + ' : ' + $_.Exception.Message }
}
function Get-Media {
  try {
    $s = Get-Session
    if ($null -eq $s) { return '{}' }
    $p = Await ($s.TryGetMediaPropertiesAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties])
    $o = @{
      title  = [string]$p.Title
      artist = [string]$p.Artist
      status = [string]$s.GetPlaybackInfo().PlaybackStatus
      app    = [string]$s.SourceAppUserModelId
    }
    return ($o | ConvertTo-Json -Compress)
  } catch { $script:mgr = $null; return (@{ error = [string]$_.Exception.Message } | ConvertTo-Json -Compress) }
}

[Console]::Out.WriteLine('READY')
while ($true) {
  $line = [Console]::In.ReadLine()
  if ($null -eq $line) { break }
  $a = $line.Trim().Split(' ')
  switch ($a[0]) {
    'bottom' {
      # HWND_BOTTOM = 1 ; SWP_NOSIZE|SWP_NOMOVE|SWP_NOACTIVATE = 0x13
      [VitroW]::SetWindowPos([IntPtr][Int64]$a[1], [IntPtr]1, 0, 0, 0, 0, 0x13) | Out-Null
    }
    'key' {
      $vk = [byte][int]$a[1]
      [VitroW]::keybd_event($vk, 0, 1, [UIntPtr]::Zero)
      [VitroW]::keybd_event($vk, 0, 3, [UIntPtr]::Zero)
    }
    'thumb' {
      [Console]::Out.WriteLine('THUMB ' + (Get-Thumb))
    }
    'media' {
      [Console]::Out.WriteLine('MEDIA ' + (Get-Media))
    }
  }
}
