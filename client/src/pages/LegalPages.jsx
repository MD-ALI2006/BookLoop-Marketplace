import { Link } from 'react-router';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';

const UPDATED = '10 Dec 2026';

function LegalPage({ title, subtitle, children }) {
  return (
    <div className="container page">
      <header className="page-head">
        <div>
          <h1 className="page-title">{title}</h1>
          <p className="page-sub">{subtitle}</p>
        </div>
      </header>
      <article className="legal">
        <ol className="legal__sections">{children}</ol>
        <p className="legal__note">
          This policy is a student project draft and should be reviewed before BookLoop is used with real buyers
          and sellers.
        </p>
      </article>
    </div>
  );
}

export function TermsPage() {
  useDocumentTitle('Terms of Service');
  return (
    <LegalPage title="Terms of Service" subtitle={`Last updated: ${UPDATED} · BookLoop`}>
      <li>
        <h2>Who can use BookLoop</h2>
        <p>
          BookLoop is for students and readers who want to buy or sell their own pre-owned books. You need an
          account with a working email address and mobile number, and you are responsible for keeping your
          password private.
        </p>
      </li>
      <li>
        <h2>Honest listings</h2>
        <p>
          List only books you own and can hand over. Describe the condition truthfully, use your own photos, and
          give the real year you got the book and a public pickup area. Mark a book reserved or sold as soon as that
          changes.
        </p>
      </li>
      <li>
        <h2>What you can’t sell</h2>
        <p>
          Pirated copies, photocopied or printed scans of copyrighted books, stolen books, and anything that isn’t a
          book are not allowed. Listings like these may be removed without notice.
        </p>
      </li>
      <li>
        <h2>Buy requests and the cart</h2>
        <p>
          A buy request, including one sent from the cart at checkout, is an offer to buy at the listed price or
          your offer. It isn’t a payment and isn’t binding until the seller accepts. Sellers are free to accept or
          decline any request.
        </p>
      </li>
      <li>
        <h2>Payment and pickup</h2>
        <p>
          BookLoop does not handle money. Buyer and seller agree on the pickup and pay each other directly, in
          person. Check the book before you pay. BookLoop is not a party to the sale and cannot refund payments.
        </p>
      </li>
      <li>
        <h2>Meeting safely</h2>
        <p>
          Meet in a public place such as your campus library or main gate, preferably during the day. Never share
          your home address in a listing or message.
        </p>
      </li>
      <li>
        <h2>Respectful use</h2>
        <p>
          Use the email and phone number you receive after an accepted request only to arrange that pickup. Spam,
          harassment, fake requests or fake listings may lead to your account being suspended.
        </p>
      </li>
      <li>
        <h2>Limitation of liability</h2>
        <p>
          BookLoop is provided as a student-built service without warranty. We don’t guarantee that a book will
          be available, accurately described, or handed over, and we are not responsible for disputes between
          buyers and sellers.
        </p>
      </li>
      <li>
        <h2>Changes to these terms</h2>
        <p>
          These terms may change as BookLoop grows. Continuing to use BookLoop after an update means you accept the
          revised terms. See also our <Link to="/privacy">Privacy Policy</Link>.
        </p>
      </li>
    </LegalPage>
  );
}

export function PrivacyPage() {
  useDocumentTitle('Privacy Policy');
  return (
    <LegalPage title="Privacy Policy" subtitle={`Last updated: ${UPDATED} · How your details are handled`}>
      <li>
        <h2>What we collect</h2>
        <p>
          Your name, email address, mobile number, college (if you add it) and password, which is stored only as a
          secure hash. We also store your listings and their photos, the buy requests you send and receive, your
          saved books and cart, your purchase history, and your notifications.
        </p>
      </li>
      <li>
        <h2>Why we collect it</h2>
        <p>
          Only to run BookLoop: showing listings, sending buy requests, putting buyers and sellers in touch once a
          request is accepted, keeping your purchase history, and notifying you about requests and sales.
        </p>
      </li>
      <li>
        <h2>What other people can see</h2>
        <p>
          Listings and seller profiles show your name, college, the books you have for sale, and how many you have
          sold. Your email address and mobile number are never shown publicly. They are shared only with the
          other person on a buy request, and only after the seller accepts it.
        </p>
      </li>
      <li>
        <h2>Photos</h2>
        <p>
          Photos are stored as you upload them. Some phones add the location where a photo was taken, so consider
          turning off location tagging in your camera before photographing your books.
        </p>
      </li>
      <li>
        <h2>Cookies and storage</h2>
        <p>
          BookLoop sets one HTTP-only cookie to keep you signed in, and remembers your light or dark theme choice
          in your browser. There are no advertising cookies, third-party trackers or analytics scripts.
        </p>
      </li>
      <li>
        <h2>How long we keep it</h2>
        <p>
          Notifications are deleted automatically after 90 days. Listings stay until you delete them. Purchase
          records are kept so buyers can look back at what they bought, even after a seller removes the listing.
        </p>
      </li>
      <li>
        <h2>Your choices</h2>
        <p>
          You can change your name, mobile number and college on your <Link to="/account">Account</Link> page, and
          edit or delete your listings in My books at any time. To have your account deleted, contact the BookLoop
          team.
        </p>
      </li>
      <li>
        <h2>Changes to this policy</h2>
        <p>
          If this policy changes, the date at the top of this page will be updated. See also our{' '}
          <Link to="/terms">Terms of Service</Link>.
        </p>
      </li>
    </LegalPage>
  );
}
