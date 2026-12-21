import type { Mail } from './smtp';

export function passwordResetMail(to: string, name: string, link: string): Mail {
  return {
    to,
    subject: 'Pautra: redefinir sua senha',
    text: [
      `Olá, ${name}.`,
      '',
      'Foi feito um pedido para redefinir a senha da sua conta no Pautra. O link abaixo vale por 1 hora e só funciona uma vez:',
      '',
      link,
      '',
      'Se não foi você, ignore esta mensagem: a senha atual continua valendo.',
    ].join('\n'),
  };
}

export function inviteMail(to: string, newsroom: string, inviter: string, link: string): Mail {
  return {
    to,
    subject: `${inviter} convidou você para ${newsroom} no Pautra`,
    text: [
      `${inviter} convidou você para a redação de ${newsroom} no Pautra.`,
      '',
      'Use o link abaixo para entrar. O convite vale por 7 dias:',
      '',
      link,
    ].join('\n'),
  };
}
