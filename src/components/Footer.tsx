import './Footer.css'

export default function Footer() {
  return (
    <footer className="app-footer">
      <div className="app-footer-inner">
        <img src="/assets/ritual-logo.jpg" alt="Ritual logo" className="footer-logo ritual" />
        <span>
          Powered by <strong>Ritual</strong> · Made by <strong>D_krypto_Saint</strong>
        </span>
        <img src="/assets/maker.jpg" alt="D_krypto_Saint" className="footer-logo maker" />
      </div>
    </footer>
  )
}
