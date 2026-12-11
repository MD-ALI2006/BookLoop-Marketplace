import { useState } from 'react';
import { Button } from '../components/Button.jsx';
import { Field } from '../components/Field.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { useToast } from '../hooks/useToast.js';
import { formatPhone } from '../utils/format.js';
import { normalizePhone, phoneError } from '../utils/validators.js';

export default function AccountPage() {
  useDocumentTitle('Your account');
  const { user, updateAccount } = useAuth();
  const toast = useToast();
  const [values, setValues] = useState({
    name: user.name,
    phone: user.phone ? formatPhone(user.phone).replace(/^\+91 /, '') : '',
    college: user.college ?? '',
  });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const bind = (name) => ({
    value: values[name],
    onChange: (e) => {
      setValues((v) => ({ ...v, [name]: e.target.value }));
      if (errors[name]) setErrors((er) => ({ ...er, [name]: undefined }));
    },
  });

  async function save(e) {
    e.preventDefault();
    const found = {};
    if (values.name.trim().length < 2) found.name = 'Name must be at least 2 characters';
    const phoneProblem = phoneError(values.phone);
    if (phoneProblem) found.phone = phoneProblem;
    setErrors(found);
    if (Object.keys(found).length) {
      requestAnimationFrame(() => document.querySelector('[aria-invalid="true"]')?.focus());
      return;
    }

    setSaving(true);
    try {
      await updateAccount({
        name: values.name.trim(),
        phone: normalizePhone(values.phone),
        college: values.college.trim(),
      });
      toast.success('Account updated');
    } catch (err) {
      if (err.fields) setErrors(err.fields);
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="container page">
      <header className="page-head">
        <div>
          <h1 className="page-title">Your account</h1>
          <p className="page-sub">Signed in as {user.email}</p>
        </div>
      </header>

      <form className="account-form form-grid" onSubmit={save} noValidate>
        {!user.phone && (
          <p className="alert alert--info">
            Add your mobile number so the other person can call you once a request is accepted.
          </p>
        )}
        <Field label="Full name" error={errors.name}>
          <input className="input" autoComplete="name" maxLength={60} {...bind('name')} />
        </Field>
        <Field
          label="Mobile number"
          prefix="+91"
          error={errors.phone}
          hint="Shared together with your email, only after a request is accepted."
        >
          <input className="input" type="tel" inputMode="tel" autoComplete="tel-national" maxLength={16} {...bind('phone')} />
        </Field>
        <Field label="College" optional error={errors.college}>
          <input className="input" autoComplete="organization" maxLength={100} {...bind('college')} />
        </Field>
        <div className="form-actions">
          <Button type="submit" loading={saving}>
            Save changes
          </Button>
        </div>
      </form>
    </div>
  );
}
