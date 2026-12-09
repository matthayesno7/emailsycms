---
title: Connect Claude
description: Add Mise to Claude (web, desktop or Claude Code) and other AI tools, and fix connection problems.
category: Claude and integrations
order: 1
---

# Connect Claude

The Mise connector gives Claude your brand kit and assets, lets it [[create]]make designs, photos and video with Mise[[/create]][[nocreate]]put your files into Figma[[/nocreate]], and gives it a place to save what it makes. Set it up once per person.

## The quickest way: sign in from Claude
1. In Claude, open **Settings → Connectors** (or **Customize → Connectors**), search for **Mise** and click **Connect**.
2. Sign in to Mise (or create your account) and click **Allow**.
3. **Start a new chat.** Connectors load when a chat starts.

That's it: no link to copy. Claude gets the same access you have in each brand. To disconnect, remove Mise in Claude's connector settings, or turn off **Claude (signed in)** under Settings → **Claude** → **Your links** in Mise.

The steps below are the other way to connect: a personal link, for Claude Code, other AI tools, or if you prefer a link.

## 1. Create your Mise link
Settings → **Claude** → **Create my link**. Copy the link straight away: it's **shown once**. It's personal, so treat it like a password.

## 2a. Claude (web and desktop)
1. In Claude, open **Settings → Connectors** → **Add custom connector**.
2. Name it **Mise** and paste your link.
3. **Start a new chat.** Connectors load when a chat starts.

Custom connectors need a Claude plan that supports them.

## 2b. Claude Code
**Easiest:** after creating your link, click **Copy setup brief** and paste it into Claude Code. Your link is already in it: Claude adds Mise and checks it's connected.

Or run this yourself in your terminal:
```
claude mcp add -s user --transport http mise "YOUR-MISE-LINK"
```
Then **restart Claude Code** (type `/exit`, then run `claude` again). Check with `claude mcp list`: mise should show as Connected.

Mise's prompts also appear in Claude Code's `/` menu.

## 2c. Other AI tools
Any tool that supports MCP connectors over HTTP (for example Cursor or Codex) can use the same link. Add a new MCP server with your Mise link as its URL, then restart the tool.

## 3. Optional: Figma
If your team designs in Figma, add the **Figma** connector too (from Claude's connector directory, or `claude mcp add -s user --transport http figma https://mcp.figma.com/mcp` in Claude Code, then sign in through `/mcp`). See [Using Mise with Figma](figma).

## 4. Bring in images from emails and files
Share an email's HTML, an ESP template or image files in a chat and Claude offers to add the images to your Mise library: it imports them into a folder, and Mise tags them, writes alt text and checks them against your brand kit. Images linked from HTML are fetched by Mise itself. For files you attach in a chat, Claude gives you a drop link for the right brand and folder: drag them in once and they're added. In Claude Code (or a chat where Claude can run code with network access), Claude uploads attached files itself. Say "always add images to Mise" and Claude will do it without asking.

## 5. Try it
In a new chat, ask: "Show me my Mise brand kit." Then try "Make a LinkedIn post for our new arrivals and save it to Mise."

## Your links
Settings → **Claude** → **Your links** lists your links with when each was last used. **Turn off** a link to stop it working straight away, for example if it was shared by mistake. Then create a new one and update Claude.

A link reaches every brand you're a member of, with your role in each.

## Problems
| What happens | What to do |
|---|---|
| Claude asks you to sign in to Mise again | Your sign-in was turned off in Mise or not used for 90 days. Click **Connect** in Claude's connector settings and sign in again. |
| Claude doesn't mention Mise or its tools | Start a **new chat** (or restart Claude Code). Check the connector is switched on in that chat. |
| "This connector link is not valid. Create a new one in Mise → Claude connector." | The link was turned off or mistyped. Create a new link and replace it in Claude. |
| Claude Code shows mise as **failed** or **needs authentication** | The link is wrong or turned off. Run `claude mcp remove -s user mise`, create a new link in Mise, and add it again. |
| "That workspace is not one of yours…" | Claude used a brand you're not a member of. Ask it to list your workspaces first. |
| "…(Your role in this brand: Viewer.)" | Your role can't do that. Ask an admin for more access. |
| "…is on Pro…" | That feature (sharing, editing, photos, video) needs the brand on Pro. |
