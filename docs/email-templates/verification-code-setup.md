# Nightfall verification email — design-only setup spec

**Status:** Preview only. Do not activate, save as a live Clerk template, change billing, or alter application code as part of this draft.

## Proposed email

- **Subject:** Your Nightfall sign-in code
- **Preheader:** Your one-time code is ready. It expires soon.
- **From:** `Nightfall` as the proposed sender name. Clerk's documented **From** setting is an email address (custom local part on your domain), so configure the actual sender address/domain separately when approved.
- **Reply-to:** Leave blank for now, or configure a monitored support address later.

## Body copy and layout

> **One quick check**
>
> # Your sign-in code
>
> Use this code to continue to Nightfall and get back to your watchlist.
>
> **[Insert the verification code here]**
>
> Expires soon. For your security, never share this code. If you didn’t request it, you can ignore this email.

Place the code prominently in its own centered, high-contrast block immediately after the short introduction. In the Clerk Dashboard editor, select the desired block and use the **Variable** control to insert the available verification-code field. Clerk's general template guide documents Handlebars values as `{{...}}` and says the Dashboard Variable control inserts available variables; it does **not** identify the verification-code placeholder. Do not guess or type an invented variable.

No CTA is needed: the recipient completes verification with the code in their sign-in flow. The included HTML's `482731` is a clearly marked fictional mock value for the visual preview only. Replace it through Clerk's variable picker before any separately approved activation; never send the mock value.

## Clerk Dashboard checklist (only if separately approved and plan-eligible)

- Template: email verification / sign-in code template.
- Name: `Nightfall — Verification code`.
- From: proposed display name `Nightfall`; configure a valid sender email/domain as required by Clerk.
- Reply-To: blank, or a monitored support address configured later.
- Subject: `Your Nightfall sign-in code`.
- Preheader: `Your one-time code is ready. It expires soon.`
- Body: use the copy and code-block placement above; insert the code using the Dashboard **Variable** picker rather than an assumed placeholder.
- Keep the expiry language consistent with the actual configured code lifetime; the draft intentionally avoids promising a specific number of minutes.
- This document is not authorization to save or activate the template.

## Plan limitation and official guidance

Clerk's current pricing comparison lists **Custom email templates: No** on Hobby (Free) and **Yes** on Pro and Business. This draft is design-only on the Free plan: do not activate the custom template or change billing. [Clerk pricing](https://clerk.com/pricing).

Official template guide: [Customizing Clerk email and SMS templates](https://clerk.com/docs/guides/customizing-clerk/email-sms-templates). It explains Handlebars variables use double curly braces (`{{...}}`) and the Dashboard's Variable control can insert available values. The general guide does not specify the verification-code variable, so use the picker and do not invent one.
