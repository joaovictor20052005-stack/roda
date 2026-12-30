; Fecha a Roda se ela estiver aberta. O padrão do electron-builder usa o PowerShell,
; que em alguns computadores demora minutos para abrir.
!macro customCheckAppRunning
  nsExec::Exec `"$SYSDIR\taskkill.exe" /IM "${APP_EXECUTABLE_FILENAME}"`
  Pop $0
  ${if} $0 == 0
    Sleep 1500
    ; Na atualização, este instalador é filho da Roda: com /T ele fecharia a si mesmo.
    ${if} ${isUpdated}
      nsExec::Exec `"$SYSDIR\taskkill.exe" /F /IM "${APP_EXECUTABLE_FILENAME}"`
    ${else}
      nsExec::Exec `"$SYSDIR\taskkill.exe" /F /T /IM "${APP_EXECUTABLE_FILENAME}"`
    ${endif}
    Pop $0
    Sleep 500
  ${endif}
!macroend
