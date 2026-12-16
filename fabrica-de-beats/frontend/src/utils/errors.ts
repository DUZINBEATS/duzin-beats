import { ApiError } from "../services/http";

const CODES: Record<string, string> = {
  invalid_credentials: "E-mail ou senha incorretos.",
  email_not_verified: "Confirme seu e-mail para entrar. Veja a caixa de entrada.",
  account_suspended: "Esta conta está suspensa. Fale com o suporte.",
  username_taken: "Este nome de usuário já está em uso.",
  csrf_failed: "A verificação de segurança falhou. Recarregue a página e tente de novo.",
  invalid_token: "Este link expirou ou já foi usado. Peça um novo.",
  invalid_current_password: "A senha atual está incorreta.",
  session_invalid: "Sua sessão expirou. Entre novamente.",
  generation_in_progress: "Já existe uma geração em andamento. Aguarde terminar.",
  box_limit: "Este projeto atingiu o limite de caixas. Exclua algumas antes de gerar.",
  project_limit: "Você atingiu o limite de projetos.",
  sample_in_use: "Este sample é usado em algum beat. Troque o instrumento antes de excluir.",
  sample_quota: "Limite de armazenamento de samples atingido.",
  ffmpeg_missing: "A exportação MP3 precisa do ffmpeg instalado no servidor. Use WAV por enquanto.",
  nothing_to_undo: "Não há o que desfazer.",
  nothing_to_redo: "Não há o que refazer.",
  group_duplicate: "Cada grupo (bateria, baixo, melodia…) só pode vir de uma caixa.",
  instrument_missing: "Um instrumento usado neste beat não existe mais.",
  not_wav: "Envie um arquivo WAV válido.",
  silent: "O arquivo é silencioso.",
  too_long: "O sample é longo demais.",
  file_too_large: "O arquivo é grande demais (máx. 20 MB).",
  rate_limited: "Muitas tentativas. Aguarde um pouco e tente de novo.",
  reference_url_invalid: "Use um link https do YouTube (youtube.com ou youtu.be).",
  password_too_short: "A senha precisa de ao menos 10 caracteres.",
  password_common: "Essa senha é muito comum. Escolha outra.",
  password_contains_identity: "A senha não pode conter seu nome de usuário ou e-mail.",
  password_repetitive: "A senha é repetitiva demais.",
  password_sequence: "A senha é uma sequência óbvia.",
  email_invalid: "Informe um e-mail válido.",
  username_invalid: "Use 3 a 30 letras minúsculas, números ou _, começando por letra.",
  username_reserved: "Este nome de usuário não está disponível.",
};

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    const specific = CODES[error.code] ?? error.details.map((d) => CODES[d.code]).find(Boolean);
    if (specific) return error.code === "rate_limited" && error.retryAfterSeconds ? `${specific} (tente em ${Math.ceil(error.retryAfterSeconds / 60)} min)` : specific;
    return error.message;
  }
  return "Não foi possível conectar ao servidor. Verifique sua conexão.";
}
