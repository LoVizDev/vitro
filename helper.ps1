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
  try {
    $s = Get-Session
    if ($null -eq $s) { return '' }
    $p = Await ($s.TryGetMediaPropertiesAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties])
    if ($null -eq $p.Thumbnail) { return '' }
    [Windows.Storage.Streams.IRandomAccessStreamWithContentType,Windows.Storage.Streams,ContentType=WindowsRuntime] | Out-Null
    $st = Await ($p.Thumbnail.OpenReadAsync()) ([Windows.Storage.Streams.IRandomAccessStreamWithContentType])
    $net = [System.IO.WindowsRuntimeStreamExtensions]::AsStreamForRead($st)
    $ms = New-Object System.IO.MemoryStream
    $net.CopyTo($ms)
    $b = [Convert]::ToBase64String($ms.ToArray())
    $ms.Dispose(); $net.Dispose()
    return $b
  } catch { return '' }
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
