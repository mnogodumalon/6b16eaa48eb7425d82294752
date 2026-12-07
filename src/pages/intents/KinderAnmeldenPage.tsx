/**
 * Kinder anmelden — 4-Schritt-Wizard.
 * Steps: 1) Erziehungsberechtigte → 2) Notfallkontakt → 3) Kinder erfassen (je Kind mit Zeltgruppe) → 4) Prüfen & verbindlich bestätigen.
 * Reads: zeltgruppen. Writes: anmeldungen, kinder (mehrere pro Durchgang, über flow.lists.kinder).
 * Composes: IntentWizardShell, Bound, Field, ListEntries, EntitySelectStep, StepNav, SummaryStep, SuccessStep.
 */
import { useState } from 'react';
import { IntentWizardShell, WizardStep } from '@/components/blocks/IntentWizardShell';
import { EntitySelectStep } from '@/components/blocks/EntitySelectStep';
import { Bound } from '@/components/blocks/Bound';
import { Field } from '@/components/blocks/Field';
import { ListEntries } from '@/components/blocks/ListEntries';
import { StepNav } from '@/components/blocks/StepNav';
import { SummaryStep } from '@/components/blocks/SummaryStep';
import { SuccessStep } from '@/components/blocks/SuccessStep';
import { fieldText } from '@/lib/journey';
import { useKinderAnmeldenFlow } from '@/lib/journey/flows/KinderAnmelden';
import { tx } from '@/i18n';

export default function KinderAnmeldenPage() {
  const [step, setStep] = useState(1);
  const flow = useKinderAnmeldenFlow({
    steps: {
      eltern_vorname: 1, eltern_nachname: 1, strasse: 1, hausnummer: 1, plz: 1, ort: 1, telefon: 1, email: 1,
      notfall_name: 2, notfall_telefon: 2, notfall_beziehung: 2,
      kind_vorname: 3, kind_nachname: 3, geburtsdatum: 3, tshirt_groesse: 3, schwimmer: 3, allergien_medikamente: 3, wunschgruppe: 3,
      verbindlich_bestaetigt: 4,
    },
    items: {
      wunschgruppe: r => ({ id: r.id, title: fieldText(r, 'gruppenname'), subtitle: fieldText(r, 'gruppenbeschreibung') || undefined }),
    },
  });
  const anm = flow.forms.anmeldungen;
  const kind = flow.forms.kinder;

  return (
    <IntentWizardShell
      title={tx('Kinder anmelden')}
      currentStep={step}
      onStepChange={setStep}
      forms={flow.formList}
      draftKey={flow.draftKey}
      intro={{
        description: tx('Eine Familie mit allen Kindern in einem Durchgang anmelden.'),
        needs: [tx('Anschrift und Telefon der Eltern'), tx('Notfallkontakt'), tx('Daten und Wunschgruppe jedes Kindes')],
      }}
    >
      <WizardStep label={tx('Eltern')} description={tx('Name, Anschrift und Kontaktdaten der Erziehungsberechtigten.')}>
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Bound form={anm} name="eltern_vorname" />
            <Bound form={anm} name="eltern_nachname" />
          </div>
          <div className="grid gap-4 sm:grid-cols-[1fr_8rem]">
            <Bound form={anm} name="strasse" />
            <Bound form={anm} name="hausnummer" />
          </div>
          <div className="grid gap-4 sm:grid-cols-[8rem_1fr]">
            <Bound form={anm} name="plz" />
            <Bound form={anm} name="ort" />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Bound form={anm} name="telefon" />
            <Bound form={anm} name="email" />
          </div>
          <StepNav hideBack onNext={() => flow.validateStep(1)} nextStepLabel={tx('Notfallkontakt')} />
        </div>
      </WizardStep>

      <WizardStep label={tx('Notfallkontakt')} description={tx('Wer ist im Notfall erreichbar?')}>
        <div className="space-y-4">
          <Bound form={anm} name="notfall_name" />
          <div className="grid gap-4 sm:grid-cols-2">
            <Bound form={anm} name="notfall_telefon" />
            <Bound form={anm} name="notfall_beziehung" />
          </div>
          <StepNav onBack={() => setStep(1)} onNext={() => flow.validateStep(2)} nextStepLabel={tx('Kinder')} />
        </div>
      </WizardStep>

      <WizardStep label={tx('Kinder')} description={tx('Jedes Kind mit Zeltgruppe erfassen und hinzufügen — auch Geschwister.')}>
        <div className="space-y-4">
          <ListEntries list={flow.lists.kinder} addLabel={tx('Kind hinzufügen')}>
            <div className="grid gap-4 sm:grid-cols-2">
              <Bound form={kind} name="kind_vorname" />
              <Bound form={kind} name="kind_nachname" />
            </div>
            <Bound form={kind} name="geburtsdatum" />
            <Bound form={kind} name="tshirt_groesse" />
            <Bound form={kind} name="schwimmer" />
            <Bound form={kind} name="allergien_medikamente" rows={2} />
            <Field form={kind} name="wunschgruppe">
              <EntitySelectStep
                {...flow.picks.wunschgruppe.select}
                {...flow.pick('wunschgruppe')}
                avatar="none"
                columns={2}
                searchPlaceholder={tx('Zeltgruppe suchen …')}
              />
            </Field>
          </ListEntries>
          <StepNav onBack={() => setStep(2)} onNext={() => flow.validateStep(3)} nextStepLabel={tx('Prüfen')} />
        </div>
      </WizardStep>

      <WizardStep label={tx('Prüfen')}>
        {!flow.submit.done && (
          <SummaryStep
            forms={flow.formList}
            submit={flow.submit}
            confirmLabel={tx('Verbindlich anmelden')}
            whatHappensNext={tx('Die Anmeldung und alle Kinder werden gespeichert und der Zeltgruppe zugeordnet.')}
          >
            <Bound form={anm} name="verbindlich_bestaetigt" />
          </SummaryStep>
        )}
      </WizardStep>

      {flow.submit.result && (
        <SuccessStep
          result={flow.submit.result}
          forms={flow.formList}
          submit={flow.submit}
          title={tx('Anmeldung bestätigt')}
          next={[{ label: tx('Weitere Familie anmelden'), onClick: () => flow.reset() }, { label: tx('Zum Dashboard'), href: '#/' }]}
        />
      )}
    </IntentWizardShell>
  );
}
