!define MUI_LANGDLL_ALWAYSSHOW

!macro NSIS_HOOK_POSTINSTALL
  CreateDirectory "$LOCALAPPDATA\com.luminamd.editor"
  FileOpen $0 "$LOCALAPPDATA\com.luminamd.editor\installer-locale.txt" w
  StrCmp $LANGUAGE 2052 0 +3
    FileWrite $0 "zh-CN"
    Goto +2
    FileWrite $0 "en-US"
  FileClose $0
!macroend
