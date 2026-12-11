import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router';
import { Button } from '../components/Button.jsx';
import { Checkbox } from '../components/Checkbox.jsx';
import { Field } from '../components/Field.jsx';
import { PasswordInput } from '../components/PasswordInput.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { useToast } from '../hooks/useToast.js';
import { normalizePhone, validateLogin, validateRegister } from '../utils/validators.js';

/** Only follow same-site relative paths after sign-in (prevents open redirects). */
function safeRedirect(from) {
  return typeof from === 'string' && from.startsWith('/') && !from.startsWith('//') ? from : '/';
}

function AuthShell({ children }) {
  return (
    <div className="auth">
      <div className="auth__art" aria-hidden="true">
        <blockquote>Every textbook on your shelf was someone’s ₹800 last year. Make it someone’s ₹300 this year.</blockquote>
        <p>BookLoop – buy and sell pre-owned books with students near you.</p>
      </div>
      <div className="auth__form">{children}</div>
    </div>
  );
}

function useAuthForm(initial, validate, action) {
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const setField = (name, value) => {
    setValues((v) => ({ ...v, [name]: value }));
    if (errors[name]) setErrors((er) => ({ ...er, [name]: undefined }));
  };

  const bind = (name) => ({
    name,
    value: values[name],
    onChange: (e) => setField(name, e.target.value),
  });

  async function onSubmit(e) {
    e.preventDefault();
    setFormError(null);
    const found = validate(values);
    setErrors(found);
    if (Object.keys(found).length) {
      // Move focus to the first invalid control so keyboard and screen-reader users land on it.
      requestAnimationFrame(() => document.querySelector('[aria-invalid="true"]')?.focus());
      return;
    }
    setSubmitting(true);
    try {
      await action(values);
    } catch (err) {
      if (err.fields) setErrors(err.fields);
      setFormError(err.fields ? null : err.message);
      setSubmitting(false);
    }
  }

  return { values, setField, bind, errors, formError, submitting, onSubmit };
}

export function LoginPage() {
  useDocumentTitle('Sign in');
  const { user, login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = safeRedirect(location.state?.from);

  const form = useAuthForm({ email: '', password: '' }, validateLogin, async (values) => {
    const u = await login({ email: values.email.trim(), password: values.password });
    toast.success(`Welcome back, ${u.name.split(' ')[0]}`);
    navigate(redirectTo, { replace: true });
  });

  if (user && !form.submitting) return <Navigate to={redirectTo} replace />;

  return (
    <AuthShell>
      <form onSubmit={form.onSubmit} noValidate className="form-grid">
        <div>
          <h1 className="page-title">Sign in</h1>
          <p className="page-sub">Welcome back. Pick up where you left off.</p>
        </div>
        {form.formError && (
          <div className="alert" role="alert">
            {form.formError}
          </div>
        )}
        <Field label="Email" error={form.errors.email}>
          <input className="input" type="email" autoComplete="email" {...form.bind('email')} />
        </Field>
        <Field label="Password" error={form.errors.password}>
          <PasswordInput autoComplete="current-password" {...form.bind('password')} />
        </Field>
        <Button type="submit" loading={form.submitting} block>
          Sign in
        </Button>
        <p className="auth__switch">
          New to BookLoop?{' '}
          <Link to="/register" state={location.state} className="text-link">
            Create an account
          </Link>
        </p>
      </form>
    </AuthShell>
  );
}

export function RegisterPage() {
  useDocumentTitle('Create an account');
  const { user, register } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = safeRedirect(location.state?.from);

  const form = useAuthForm(
    { name: '', email: '', phone: '', password: '', college: '', acceptTerms: false },
    validateRegister,
    async (values) => {
      await register({
        name: values.name.trim(),
        email: values.email.trim(),
        phone: normalizePhone(values.phone),
        password: values.password,
        college: values.college.trim(),
        acceptTerms: values.acceptTerms,
      });
      toast.success('Account created');
      navigate(redirectTo, { replace: true });
    },
  );

  if (user && !form.submitting) return <Navigate to={redirectTo} replace />;

  return (
    <AuthShell>
      <form onSubmit={form.onSubmit} noValidate className="form-grid">
        <div>
          <h1 className="page-title">Create an account</h1>
          <p className="page-sub">Free, and it takes a minute. You’ll need it to buy or sell.</p>
        </div>
        {form.formError && (
          <div className="alert" role="alert">
            {form.formError}
          </div>
        )}
        <Field label="Full name" error={form.errors.name}>
          <input className="input" autoComplete="name" maxLength={60} {...form.bind('name')} />
        </Field>
        <Field label="Email" error={form.errors.email} hint="Shared with the other person only after a request is accepted.">
          <input className="input" type="email" autoComplete="email" {...form.bind('email')} />
        </Field>
        <Field label="Mobile number" prefix="+91" error={form.errors.phone} hint="Shared together with your email, only after a request is accepted.">
          <input className="input" type="tel" inputMode="tel" autoComplete="tel-national" maxLength={16} {...form.bind('phone')} />
        </Field>
        <Field label="Password" error={form.errors.password} hint="At least 8 characters, with a letter and a number.">
          <PasswordInput autoComplete="new-password" maxLength={128} {...form.bind('password')} />
        </Field>
        <Field label="College" optional error={form.errors.college}>
          <input className="input" autoComplete="organization" maxLength={100} {...form.bind('college')} />
        </Field>
        <Checkbox
          name="acceptTerms"
          checked={form.values.acceptTerms}
          onChange={(e) => form.setField('acceptTerms', e.target.checked)}
          error={form.errors.acceptTerms}
          label={
            <>
              I agree to the{' '}
              <Link to="/terms" target="_blank" rel="noopener">
                Terms of Service
              </Link>{' '}
              and{' '}
              <Link to="/privacy" target="_blank" rel="noopener">
                Privacy Policy
              </Link>{' '}
              (required)
            </>
          }
        />
        <Button type="submit" loading={form.submitting} block>
          Create account
        </Button>
        <p className="auth__switch">
          Already have an account?{' '}
          <Link to="/login" state={location.state} className="text-link">
            Sign in
          </Link>
        </p>
      </form>
    </AuthShell>
  );
}
