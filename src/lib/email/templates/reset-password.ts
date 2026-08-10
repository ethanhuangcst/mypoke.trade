import type { UiLocale } from "@/agent/types";

export type ResetEmailContent = {
  subject: string;
  html: string;
  text: string;
};

type Copy = {
  subject: string;
  greeting: string;
  body: string;
  linkLabel: string;
  footer: string;
};

const COPY: Record<UiLocale, Copy> = {
  en: {
    subject: "Reset your mypoke.trade password",
    greeting: "Hello,",
    body:
      "We received a request to reset the password for your mypoke.trade account. Click the link below to choose a new password. This link expires in 30 minutes. If you did not make this request, you can ignore this email.",
    linkLabel: "Reset password",
    footer:
      "If the button above does not work, copy and paste this link into your browser:",
  },
  "zh-CN": {
    subject: "重置你的 mypoke.trade 密码",
    greeting: "你好，",
    body:
      "我们收到了重置你的 mypoke.trade 账户密码的请求。点击下方链接设置新密码。该链接将在 30 分钟后失效。如果这不是你本人的操作，请忽略此邮件。",
    linkLabel: "重置密码",
    footer: "如果上方按钮无法点击，请复制以下链接到浏览器打开：",
  },
  ja: {
    subject: "mypoke.trade のパスワードをリセット",
    greeting: "こんにちは、",
    body:
      "mypoke.trade アカウントのパスワードリセットの依頼を受け付けました。下のリンクを押して新しいパスワードを設定してください。このリンクは 30 分で有効期限が切れます。ご本人の依頼でない場合は、このメールを無視してください。",
    linkLabel: "パスワードをリセット",
    footer:
      "上のボタンが機能しない場合は、以下のリンクをコピーしてブラウザに貼り付けてください：",
  },
};

export function buildResetEmail(input: {
  locale: UiLocale;
  resetUrl: string;
}): ResetEmailContent {
  const copy = COPY[input.locale] ?? COPY.en;
  const html = [
    `<p>${copy.greeting}</p>`,
    `<p>${copy.body}</p>`,
    `<p><a href="${input.resetUrl}">${copy.linkLabel}</a></p>`,
    `<p>${copy.footer}</p>`,
    `<p>${input.resetUrl}</p>`,
  ].join("\n");
  const text = [
    copy.greeting,
    "",
    copy.body,
    "",
    `${copy.linkLabel}: ${input.resetUrl}`,
  ].join("\n");
  return { subject: copy.subject, html, text };
}

export function buildResetUrl(params: {
  appUrl: string;
  locale: UiLocale;
  token: string;
}): string {
  const base = params.appUrl.replace(/\/$/, "");
  return `${base}/${params.locale}/account/reset?token=${encodeURIComponent(
    params.token,
  )}`;
}
