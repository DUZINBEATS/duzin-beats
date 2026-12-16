import { AppShell } from "../../components/layout/layout";
import { Alert } from "../../components/ui/ui";

const DRAFT = "MINUTA TÉCNICA para revisão por advogado. Não é aconselhamento jurídico. Os campos entre colchetes precisam ser preenchidos pelo controlador antes de publicar.";

export function TermsPage() {
  return (
    <AppShell crumbs={<span>Termos de uso</span>}>
      <main className="page legal">
        <h1>Termos de uso</h1>
        <Alert kind="info">{DRAFT}</Alert>
        <h2>1. Quem somos</h2><p>A Fábrica de Beats é operada por [RAZÃO SOCIAL], CNPJ [CNPJ], [ENDEREÇO]. Contato: [E-MAIL DE SUPORTE].</p>
        <h2>2. O serviço</h2><p>Geramos composições (quatro Beat Boxes por geração), permitimos editá-las, combiná-las e exportá-las. Os instrumentos embutidos são sintetizados pela plataforma.</p>
        <h2>3. Sua conta</h2><p>Você é responsável pelo uso da sua conta e deve manter a senha em sigilo. Podemos suspender contas em caso de fraude, abuso ou violação destes termos, registrando o motivo.</p>
        <h2>4. Seu conteúdo</h2><p>Você declara ter autorização para enviar samples e áudios de referência. Não envie conteúdo que viole direitos de terceiros. Referências do YouTube são exibidas apenas pelo player oficial; não baixamos nem armazenamos esse áudio.</p>
        <h2>5. Licença das músicas geradas</h2><p>[DEFINIR COM ADVOGADO: titularidade, uso comercial, créditos, restrições e responsabilidade por semelhança com obras existentes]. Até essa definição, a plataforma não promete direitos comerciais exclusivos sobre os beats gerados.</p>
        <h2>6. Planos e pagamentos</h2><p>Os planos são pagos por período de 30 dias, via Pix ou cartão, sem renovação automática. Os créditos mensais renovam a cada ciclo e não acumulam. Política de reembolso e de créditos adicionais: [DEFINIR]. Valores e cotas podem mudar para novas cobranças, com aviso.</p>
        <h2>7. Disponibilidade e limites</h2><p>O serviço é fornecido como está, sem garantia de funcionamento ininterrupto. [DEFINIR LIMITAÇÃO DE RESPONSABILIDADE].</p>
        <h2>8. Alterações e foro</h2><p>Podemos atualizar estes termos com aviso prévio. Foro: [COMARCA].</p>
      </main>
    </AppShell>
  );
}

export function PrivacyPage() {
  return (
    <AppShell crumbs={<span>Privacidade</span>}>
      <main className="page legal">
        <h1>Política de privacidade (LGPD)</h1>
        <Alert kind="info">{DRAFT}</Alert>
        <h2>Controlador e encarregado</h2><p>[RAZÃO SOCIAL] — Encarregado (DPO): [NOME E CONTATO].</p>
        <h2>Dados que tratamos</h2>
        <ul><li>Conta: nome de exibição, usuário, e-mail e senha (guardada somente como hash Argon2id).</li><li>Sessão e segurança: endereço IP (mascarado nas sessões), navegador e registros de auditoria.</li><li>Conteúdo: projetos, beats, versões, samples e áudios de referência que você envia, e os arquivos de áudio gerados.</li><li>Cobrança: plano, valores e situação dos pagamentos. Os dados do cartão ficam com o provedor de pagamento; não os recebemos.</li></ul>
        <h2>Para quê (bases legais)</h2><p>Executar o contrato (gerar, editar e exportar), cumprir obrigações legais (registros fiscais), proteger a plataforma (segurança e prevenção a fraude) e, quando for o caso, com seu consentimento.</p>
        <h2>Com quem compartilhamos</h2><p>Provedor de pagamento ([MERCADO PAGO OU OUTRO]), provedor de hospedagem ([PROVEDOR]), provedor de e-mail ([PROVEDOR]) e, se você usar o assistente, o provedor de IA configurado ([PROVEDOR]). Não vendemos seus dados.</p>
        <h2>Seus direitos</h2><p>Em <strong>Conta → Privacidade e dados</strong> você baixa seus dados em JSON e exclui sua conta. A exclusão apaga projetos, caixas, samples e arquivos; os registros de pagamento permanecem sem vínculo com você pelo prazo da obrigação fiscal [PRAZO]. Outros pedidos: [E-MAIL DO ENCARREGADO].</p>
        <h2>Retenção e segurança</h2><p>Mantemos os dados enquanto a conta existir. Sessões e registros de auditoria têm prazo de retenção [PRAZO]. Usamos HTTPS, senhas com hash forte, isolamento por usuário e arquivos privados.</p>
      </main>
    </AppShell>
  );
}
