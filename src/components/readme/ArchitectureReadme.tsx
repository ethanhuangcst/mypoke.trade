"use client";

import { useTranslations } from "next-intl";
import { ArchitectureDiagram } from "./ArchitectureDiagram";

/** Body markup mirrors specs/ui-mockup/22-readme.html (chrome comes from AppHeader). */
export function ArchitectureReadme() {
  const t = useTranslations("readme");

  return (
    <main className="readme-page" data-testid="readme-page">
      <header className="readme-hero">
        <h1 data-testid="readme-title">{t("title")}</h1>
        <div className="readme-lead">
          <p>{t("leadIntro")}</p>
          <ul>
            <li>
              {t.rich("leadWeb", {
                strong: (chunks) => <strong>{chunks}</strong>,
              })}
            </li>
            <li>
              {t.rich("leadAgent", {
                strong: (chunks) => <strong>{chunks}</strong>,
              })}
            </li>
            <li>
              {t.rich("leadRag", {
                strong: (chunks) => <strong>{chunks}</strong>,
                corpus: (chunks) => <strong>{chunks}</strong>,
              })}
            </li>
          </ul>
          <p>{t("leadOutro")}</p>
        </div>
        <ul className="readme-meta">
          <li>{t("metaRegion")}</li>
          <li>{t("metaCatalog")}</li>
          <li>{t("metaDb")}</li>
        </ul>
      </header>

      <section className="readme-section" aria-labelledby="goals-title">
        <h2 id="goals-title">{t("goalsTitle")}</h2>
        <table className="readme-table">
          <thead>
            <tr>
              <th>{t("goalsThGoal")}</th>
              <th>{t("goalsThMeaning")}</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>{t("goalBrowse")}</td>
              <td>{t("goalBrowseDesc")}</td>
            </tr>
            <tr>
              <td>{t("goalPersist")}</td>
              <td>{t("goalPersistDesc")}</td>
            </tr>
            <tr>
              <td>{t("goalAi")}</td>
              <td>{t("goalAiDesc")}</td>
            </tr>
            <tr>
              <td>{t("goalRag")}</td>
              <td>{t("goalRagDesc")}</td>
            </tr>
            <tr>
              <td>{t("goalDegrade")}</td>
              <td>{t("goalDegradeDesc")}</td>
            </tr>
            <tr>
              <td>{t("goalLatency")}</td>
              <td>{t("goalLatencyDesc")}</td>
            </tr>
            <tr>
              <td>{t("goalEvolve")}</td>
              <td>{t("goalEvolveDesc")}</td>
            </tr>
          </tbody>
        </table>
      </section>

      <section className="readme-section" aria-labelledby="diagram-title">
        <h2 id="diagram-title">{t("diagramTitle")}</h2>
        <p className="readme-prose">
          {t.rich("diagramProse", {
            code: (chunks) => <code>{chunks}</code>,
          })}
        </p>
        <figure className="readme-diagram">
          <ArchitectureDiagram
            ariaLabel={t("diagramAria")}
            webSub={t("diagramWebSub")}
            agentSub={t("diagramAgentSub")}
          />
          <figcaption className="readme-diagram-note">{t("diagramNote")}</figcaption>
        </figure>
      </section>

      <section className="readme-section" aria-labelledby="principles-title">
        <h2 id="principles-title">{t("principlesTitle")}</h2>
        <table className="readme-table readme-table--principles">
          <thead>
            <tr>
              <th>{t("principlesThPrinciple")}</th>
              <th>{t("principlesThMeaning")}</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>{t("p1Title")}</td>
              <td>{t("p1Body")}</td>
            </tr>
            <tr>
              <td>{t("p2Title")}</td>
              <td>{t("p2Body")}</td>
            </tr>
            <tr>
              <td>{t("p3Title")}</td>
              <td>
                {t.rich("p3Body", {
                  code: (chunks) => <code>{chunks}</code>,
                })}
              </td>
            </tr>
            <tr>
              <td>{t("p4Title")}</td>
              <td>
                {t.rich("p4Body", {
                  code: (chunks) => <code>{chunks}</code>,
                })}
              </td>
            </tr>
            <tr>
              <td>{t("p5Title")}</td>
              <td>{t("p5Body")}</td>
            </tr>
            <tr>
              <td>{t("p6Title")}</td>
              <td>{t("p6Body")}</td>
            </tr>
          </tbody>
        </table>
      </section>

      <section className="readme-section" aria-labelledby="services-title">
        <h2 id="services-title">{t("svcTitle")}</h2>
        <div className="readme-svc-grid" data-testid="readme-svc-grid">
          <article className="readme-svc readme-svc--web">
            <h3>
              mypoke-web <span className="port">:3000</span>
            </h3>
            <p className="readme-svc-sum">{t("svcWebRole")}</p>
            <ul>
              <li>
                <strong>{t("svcWeb1k")}</strong>
                {t("svcSep")}
                {t("svcWeb1v")}
              </li>
              <li>
                <strong>{t("svcWeb2k")}</strong>
                {t("svcSep")}
                {t("svcWeb2v")}
              </li>
              <li>
                <strong>{t("svcWeb3k")}</strong>
                {t("svcSep")}
                {t("svcWeb3v")}
              </li>
              <li>
                <strong>{t("svcWeb4k")}</strong>
                {t("svcSep")}
                {t("svcWeb4v")}
              </li>
              <li>
                <strong>{t("svcWeb5k")}</strong>
                {t("svcSep")}
                {t("svcWeb5v")}
              </li>
              <li>
                <strong>{t("svcWeb6k")}</strong>
                {t("svcSep")}
                {t("svcWeb6v")}
              </li>
              <li>
                <strong>{t("svcWeb7k")}</strong>
                {t("svcSep")}
                {t("svcWeb7v")}
              </li>
            </ul>
          </article>
          <article className="readme-svc readme-svc--agent">
            <h3>
              poketrade-agent <span className="port">:3101</span>
            </h3>
            <p className="readme-svc-sum">{t("svcAgentRole")}</p>
            <ul>
              <li>
                <strong>C1</strong> {t("svcAgent1v")}
              </li>
              <li>
                <strong>C2</strong> {t("svcAgent2v")}
              </li>
              <li>
                <strong>C3</strong> {t("svcAgent3v")}
              </li>
              <li>
                <strong>C4</strong> {t("svcAgent4v")}
              </li>
              <li>
                <strong>C5</strong> {t("svcAgent5v")}
              </li>
              <li>
                <strong>C6</strong> {t("svcAgent6v")}
              </li>
              <li>
                <strong>C7</strong> {t("svcAgent7v")}
              </li>
            </ul>
          </article>
          <article className="readme-svc readme-svc--rag" data-testid="readme-svc-rag">
            <h3>
              poke-rag <span className="port">:3102</span>
            </h3>
            <p className="readme-svc-sum">
              {t("svcRagSumLine1")}
              <br />
              {t.rich("svcRagSumLine2", {
                strong: (chunks) => <strong>{chunks}</strong>,
              })}
            </p>
            <ul>
              <li>
                <strong>{t("svcRag1k")}</strong>
                {t("svcSep")}
                {t("svcRag1v")}
              </li>
              <li>
                <strong>{t("svcRag2k")}</strong>
                {t("svcSep")}
                <code>knowledge/corpus/{"{topic}"}</code>
              </li>
              <li>{t("svcRagTopics")}</li>
              <li>
                <strong>{t("svcRag4k")}</strong>
                {t("svcSep")}
                {t("svcRag4v")}
              </li>
              <li>
                <strong>{t("svcRag5k")}</strong>
                {t("svcSep")}
                {t("svcRag5v")}
              </li>
              <li>
                <strong>{t("svcRag6k")}</strong>
                {t("svcSep")}
                {t("svcRag6v")}
              </li>
            </ul>
          </article>
        </div>
      </section>

      <footer className="readme-docfoot">
        <p>
          {t.rich("footSources", {
            code: (chunks) => <code>{chunks}</code>,
          })}
        </p>
        <p>
          {t.rich("footRoute", {
            code: (chunks) => <code>{chunks}</code>,
          })}
        </p>
      </footer>
    </main>
  );
}
