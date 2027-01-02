import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'

import { PRIVACY_NOTICE_VERSION } from '@/screens/register/validators'

const EFFECTIVE_DATE = '2027-01-01'

/**
 * KVKK Law No. 6698 Article 10 Privacy Notice (*Aydınlatma Metni*) at `/privacy`.
 *
 * Bilingual (TR/EN) disclosure covering data controller identity, personal data
 * categories and cookies, legal bases, processors & cross-border transfers,
 * retention & self-service hard deletion, and KVKK Article 11 data-subject rights.
 */
export function PrivacyNoticeScreen() {
  const { t } = useTranslation()

  return (
    <article
      data-screen="PRIVACY"
      className="mx-auto flex w-full max-w-[780px] flex-col gap-8 rounded-[2px] border border-[var(--border-strong)] bg-card p-6 text-card-foreground sm:p-8"
    >
      <header className="flex flex-col gap-3">
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
          {t('privacy.title')}
        </h1>
        <p className="text-sm leading-relaxed text-muted-foreground">
          {t('privacy.subtitle')}
        </p>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-y border-border py-2.5 font-mono text-xs text-muted-foreground">
          <span>
            {t('privacy.versionLabel')}:{' '}
            <strong className="font-medium text-foreground">
              {PRIVACY_NOTICE_VERSION}
            </strong>
          </span>
          <span>
            {t('privacy.effectiveDateLabel')}:{' '}
            <strong className="font-medium text-foreground">
              {EFFECTIVE_DATE}
            </strong>
          </span>
        </div>
      </header>

      <div className="flex flex-col gap-6 text-sm leading-relaxed text-muted-foreground">
        <section
          aria-labelledby="privacy-controller-heading"
          className="flex flex-col gap-2"
        >
          <h2
            id="privacy-controller-heading"
            className="text-base font-semibold text-foreground"
          >
            {t('privacy.controllerHeading')}
          </h2>
          <p>{t('privacy.controllerBody')}</p>
        </section>

        <section
          aria-labelledby="privacy-data-heading"
          className="flex flex-col gap-2"
        >
          <h2
            id="privacy-data-heading"
            className="text-base font-semibold text-foreground"
          >
            {t('privacy.dataHeading')}
          </h2>
          <p>{t('privacy.dataIntro')}</p>
          <ul className="list-disc space-y-2 pl-5">
            <li>{t('privacy.dataAnonymous')}</li>
            <li>{t('privacy.dataAccount')}</li>
            <li>{t('privacy.dataCookies')}</li>
          </ul>
        </section>

        <section
          aria-labelledby="privacy-legal-basis-heading"
          className="flex flex-col gap-2"
        >
          <h2
            id="privacy-legal-basis-heading"
            className="text-base font-semibold text-foreground"
          >
            {t('privacy.legalBasisHeading')}
          </h2>
          <p>{t('privacy.legalBasisBody')}</p>
        </section>

        <section
          aria-labelledby="privacy-processors-heading"
          className="flex flex-col gap-2"
        >
          <h2
            id="privacy-processors-heading"
            className="text-base font-semibold text-foreground"
          >
            {t('privacy.processorsHeading')}
          </h2>
          <p>{t('privacy.processorsBody')}</p>
        </section>

        <section
          aria-labelledby="privacy-retention-heading"
          className="flex flex-col gap-2"
        >
          <h2
            id="privacy-retention-heading"
            className="text-base font-semibold text-foreground"
          >
            {t('privacy.retentionHeading')}
          </h2>
          <p>{t('privacy.retentionBody')}</p>
          <p>
            <Link
              to="/settings"
              className="font-medium text-foreground underline underline-offset-4 hover:text-[var(--brand-accent)]"
            >
              {t('privacy.retentionSettingsLink')}
            </Link>
          </p>
        </section>

        <section
          aria-labelledby="privacy-rights-heading"
          className="flex flex-col gap-2"
        >
          <h2
            id="privacy-rights-heading"
            className="text-base font-semibold text-foreground"
          >
            {t('privacy.rightsHeading')}
          </h2>
          <p>{t('privacy.rightsIntro')}</p>
          <ul className="list-disc space-y-1.5 pl-5">
            <li>{t('privacy.rightLearn')}</li>
            <li>{t('privacy.rightInfo')}</li>
            <li>{t('privacy.rightPurpose')}</li>
            <li>{t('privacy.rightTransfer')}</li>
            <li>{t('privacy.rightRectify')}</li>
            <li>{t('privacy.rightDelete')}</li>
            <li>{t('privacy.rightObject')}</li>
          </ul>
          <p>{t('privacy.rightsContact')}</p>
        </section>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border pt-6 text-sm">
        <Link
          to="/register"
          className="font-medium text-foreground underline underline-offset-4 hover:text-[var(--brand-accent)]"
        >
          {t('privacy.backToRegister')}
        </Link>
        <Link
          to="/"
          className="font-medium text-foreground underline underline-offset-4 hover:text-[var(--brand-accent)]"
        >
          {t('privacy.backToHome')}
        </Link>
      </div>
    </article>
  )
}
