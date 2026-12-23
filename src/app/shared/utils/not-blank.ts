import { AbstractControl, ValidationErrors } from '@angular/forms';

/** Like `Validators.required`, but a value of only spaces counts as empty. */
export function notBlank(control: AbstractControl): ValidationErrors | null {
  const value: unknown = control.value;
  return typeof value === 'string' && value.trim() !== '' ? null : { required: true };
}
