import type { SyntheticEvent } from 'react';
import Alert, { type AlertColor } from '@mui/material/Alert';
import Snackbar, { type SnackbarCloseReason } from '@mui/material/Snackbar';

export type ValidationSnackbarProps = {
  /** Текст ошибки; `null` скрывает уведомление. */
  message: string | null;
  /** Вызывается при закрытии по таймеру, клику или Escape. */
  onClose: () => void;
  severity?: AlertColor;
  autoHideDuration?: number | null;
};

/**
 * Всплывающее уведомление об ошибке формы в правом верхнем углу окна.
 *
 * Нужно для длинных форм: ошибка не теряется над полями, а появляется поверх
 * страницы и остаётся видимой, даже если пользователь прокрутил форму вниз.
 * Отступ сверху оставляет место под липким `AppBar`.
 */
export function ValidationSnackbar({
  message,
  onClose,
  severity = 'error',
  autoHideDuration = 6000,
}: ValidationSnackbarProps) {
  function handleClose(_event: SyntheticEvent | Event, reason?: SnackbarCloseReason) {
    if (reason === 'clickaway') {
      return;
    }
    onClose();
  }

  return (
    <Snackbar
      open={Boolean(message)}
      autoHideDuration={autoHideDuration}
      onClose={handleClose}
      anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
      sx={{ mt: { xs: 7, sm: 8 } }}
    >
      <Alert
        severity={severity}
        variant="filled"
        role="alert"
        closeText="Закрыть"
        onClose={onClose}
        sx={{ width: '100%', alignItems: 'center' }}
      >
        {message}
      </Alert>
    </Snackbar>
  );
}
