import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { CATEGORIES, CONDITIONS } from '../utils/constants.js';
import { bookAge, formatPrice, savingPercent } from '../utils/format.js';
import { validateBook } from '../utils/validators.js';
import { ClothCover } from './BookCover.jsx';
import { Button } from './Button.jsx';
import { Field } from './Field.jsx';
import { revokeItem } from '../utils/photoItems.js';
import { ImagePicker } from './ImagePicker.jsx';

const EMPTY_BOOK = {
  title: '',
  author: '',
  isbn: '',
  edition: '',
  purchaseYear: '',
  category: '',
  condition: '',
  price: '',
  mrp: '',
  location: '',
  description: '',
};

/**
 * The listing form shared by "Sell a book" and "Edit listing".
 * `minPhotos` is 0 when editing a listing that never had photos (it keeps its generated cover).
 * `onSubmit(values, items)` does the API work; if it throws an ApiError, field errors are
 * shown inline and the message at the top of the form.
 */
export function BookForm({ initialValues = EMPTY_BOOK, initialItems = [], minPhotos = 1, submitLabel, onSubmit }) {
  const navigate = useNavigate();
  const [values, setValues] = useState(initialValues);
  const [items, setItems] = useState(initialItems);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  // Release object URLs of picked files when the form goes away.
  const itemsRef = useRef(items);
  itemsRef.current = items;
  useEffect(() => () => itemsRef.current.forEach(revokeItem), []);

  const set = (name) => (e) => {
    const digitsOnly = name === 'price' || name === 'mrp' || name === 'purchaseYear';
    const value = digitsOnly ? e.target.value.replace(/\D/g, '') : e.target.value;
    setValues((v) => ({ ...v, [name]: value }));
    if (errors[name]) setErrors((er) => ({ ...er, [name]: undefined }));
  };

  async function submit(e) {
    e.preventDefault();
    setFormError(null);
    const found = validateBook(values, items.length, minPhotos);
    setErrors(found);
    if (Object.keys(found).length) {
      // Move focus to the first invalid control so keyboard and screen-reader users land on it.
      requestAnimationFrame(() => document.querySelector('[aria-invalid="true"]')?.focus());
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit(values, items);
    } catch (err) {
      if (err.fields) setErrors(err.fields);
      setFormError(err.message);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      setSubmitting(false);
    }
  }

  const saving = values.price !== '' && values.mrp !== '' ? savingPercent(Number(values.price), Number(values.mrp)) : null;
  const previewUrl = items[0]?.url;
  const thisYear = new Date().getFullYear();
  const yearNumber = Number(values.purchaseYear);
  const age = values.purchaseYear.length === 4 && yearNumber <= thisYear ? bookAge(yearNumber) : null;

  return (
    <div className="sell">
      <form onSubmit={submit} noValidate>
        {formError && (
          <div className="alert" role="alert" style={{ marginBottom: 'var(--s-6)' }}>
            {formError}
          </div>
        )}

        <section className="form-section" aria-labelledby="photos-title">
          <div>
            <h2 id="photos-title" className="form-section__title">
              Photos
            </h2>
            <p className="form-section__desc">
              Up to 4 photos, JPG, PNG or WebP, 5 MB each. The first one is the cover. Include any wear or notes.
            </p>
          </div>
          <ImagePicker
            items={items}
            onChange={setItems}
            error={errors.images}
            onError={(msg) => setErrors((er) => ({ ...er, images: msg ?? undefined }))}
          />
        </section>

        <section className="form-section" aria-labelledby="details-title">
          <h2 id="details-title" className="form-section__title">
            About the book
          </h2>
          <Field label="Title" error={errors.title}>
            <input className="input" value={values.title} onChange={set('title')} maxLength={150} autoComplete="off" />
          </Field>
          <Field label="Author" error={errors.author}>
            <input className="input" value={values.author} onChange={set('author')} maxLength={100} autoComplete="off" />
          </Field>
          <div className="form-grid form-grid--2">
            <Field label="Category" error={errors.category}>
              <select className="select" value={values.category} onChange={set('category')}>
                <option value="">Choose a category</option>
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Edition" optional error={errors.edition}>
              <input className="input" value={values.edition} onChange={set('edition')} maxLength={40} placeholder="e.g. 3rd" />
            </Field>
          </div>
          <div className="form-grid form-grid--2">
            <Field
              label="Year you got it"
              error={errors.purchaseYear}
              hint={age ? `Buyers will see: ${age.toLowerCase()}.` : 'Roughly when you bought it. Shows buyers how old the book is.'}
            >
              <input
                className="input"
                inputMode="numeric"
                placeholder={`e.g. ${thisYear - 1}`}
                maxLength={4}
                value={values.purchaseYear}
                onChange={set('purchaseYear')}
              />
            </Field>
            <Field label="ISBN" optional hint="On the back cover or copyright page." error={errors.isbn}>
              <input className="input" value={values.isbn} onChange={set('isbn')} inputMode="numeric" maxLength={17} />
            </Field>
          </div>

          <fieldset className="field" style={{ border: 0, padding: 0, margin: 0 }} aria-describedby={errors.condition ? 'condition-error' : undefined}>
            <legend className="field__label" style={{ marginBottom: 'var(--s-2)' }}>
              Condition
            </legend>
            <div className="choice-grid">
              {CONDITIONS.map((c) => (
                <label key={c.value} className="choice">
                  <input
                    type="radio"
                    name="condition"
                    value={c.value}
                    checked={values.condition === c.value}
                    onChange={set('condition')}
                    aria-invalid={errors.condition ? 'true' : undefined}
                  />
                  <span className="choice__title">{c.label}</span>
                  <span className="choice__desc">{c.description}</span>
                </label>
              ))}
            </div>
            {errors.condition && (
              <p id="condition-error" className="field__error">
                {errors.condition}
              </p>
            )}
          </fieldset>
        </section>

        <section className="form-section" aria-labelledby="price-title">
          <h2 id="price-title" className="form-section__title">
            Price and pickup
          </h2>
          <div className="form-grid form-grid--2">
            <Field label="Your price" prefix="₹" error={errors.price} hint="Most textbooks sell at 40–60% of MRP.">
              <input className="input" inputMode="numeric" value={values.price} onChange={set('price')} />
            </Field>
            <Field
              label="MRP"
              prefix="₹"
              optional
              error={errors.mrp}
              hint={saving ? `Buyers save ${saving}%.` : 'The price printed on the book.'}
            >
              <input className="input" inputMode="numeric" value={values.mrp} onChange={set('mrp')} />
            </Field>
          </div>
          <Field label="Pickup location" hint="Your campus or area. Don’t include your home address." error={errors.location}>
            <input className="input" value={values.location} onChange={set('location')} maxLength={80} placeholder="e.g. Atria campus, Yelahanka" />
          </Field>
          <Field label="Notes for buyers" optional error={errors.description}>
            <textarea
              className="textarea"
              value={values.description}
              onChange={set('description')}
              maxLength={1000}
              placeholder="Highlighting, missing pages, solved answers, anything a buyer should know."
            />
          </Field>
        </section>

        <div className="form-actions">
          <Button type="submit" loading={submitting}>
            {submitLabel}
          </Button>
          <Button variant="ghost" onClick={() => navigate(-1)} disabled={submitting}>
            Cancel
          </Button>
        </div>
      </form>

      <aside className="sell__aside" aria-label="Listing preview">
        <div className="sell__preview book-tile">
          <div className="book-tile__cover">
            {previewUrl ? (
              <img src={previewUrl} alt="" />
            ) : (
              <ClothCover title={values.title || 'Your book title'} author={values.author || 'Author'} />
            )}
          </div>
          <div>
            <p className="book-tile__title">{values.title || 'Your book title'}</p>
            <p className="book-tile__author">{values.author || 'Author'}</p>
          </div>
          <div className="book-tile__meta">
            <span className="price">{values.price ? formatPrice(Number(values.price)) : '₹ –'}</span>
          </div>
        </div>
        <ul className="sell__tips">
          <li>Photograph the cover in daylight, plus one page with notes if any.</li>
          <li>Meet in a public place on campus.</li>
          <li>Mark the book sold in My books once it’s handed over.</li>
        </ul>
      </aside>
    </div>
  );
}
