"use server";

import { auth } from "@clerk/nextjs/server";
import { revalidatePath } from "next/cache";

import type { ActionResult } from "@/lib/action-result";
import { getErrorMessage } from "@/lib/errors";
import { CARD_NAME_MAX, CARD_NAME_MIN, USER_NAME_MAX, USER_NAME_MIN } from "@/lib/limits";
import type { Model, User, UserProvider } from "@/lib/schema";
import {
  cardService,
  type CardWithNames,
  type CreateCardInput,
  type CreateCardResponse,
} from "@/lib/services/card";
import { providerService, type ConnectProviderInput } from "@/lib/services/provider";
import { userService } from "@/lib/services/user";
import { getActiveWorkspace } from "@/features/workspaces/queries";

async function requireUserId(): Promise<string> {
  const { userId } = await auth.protect();
  if (!userId) {
    throw new Error("Unauthorized");
  }
  return userId;
}

export async function updateProfileAction(formData: FormData): Promise<ActionResult<User>> {
  await requireUserId();
  try {
    const name = formData.get("name");
    if (typeof name !== "string") {
      return { ok: false, error: "Name is required" };
    }
    const trimmed = name.trim();
    if (trimmed.length < USER_NAME_MIN || trimmed.length > USER_NAME_MAX) {
      return {
        ok: false,
        error: `Name must be between ${USER_NAME_MIN} and ${USER_NAME_MAX} characters`,
      };
    }
    const imageValue = formData.get("image");
    const image = imageValue instanceof File && imageValue.size > 0 ? imageValue : undefined;
    const updated = await userService.update({ name: trimmed, image });
    revalidatePath("/welcome");
    return { ok: true, data: updated };
  } catch (caught) {
    return { ok: false, error: getErrorMessage(caught, "Failed to update your profile") };
  }
}

export async function connectProviderAction(
  input: ConnectProviderInput,
): Promise<ActionResult<UserProvider>> {
  await requireUserId();
  try {
    const { active } = await getActiveWorkspace();
    if (!active) {
      return { ok: false, error: "No active workspace" };
    }
    const provider = await providerService.connect(active.workspace_id, input);
    revalidatePath("/welcome");
    return { ok: true, data: provider };
  } catch (caught) {
    return { ok: false, error: getErrorMessage(caught, "Failed to connect provider") };
  }
}

export async function disconnectProviderAction(
  providerId: string,
): Promise<ActionResult<UserProvider>> {
  await requireUserId();
  try {
    const provider = await providerService.disconnect(providerId);
    revalidatePath("/welcome");
    return { ok: true, data: provider };
  } catch (caught) {
    return { ok: false, error: getErrorMessage(caught, "Failed to disconnect provider") };
  }
}

export async function loadProviderModelsAction(
  providerId: string,
): Promise<ActionResult<Model[]>> {
  await requireUserId();
  try {
    const models = await providerService.models(providerId);
    return { ok: true, data: models };
  } catch (caught) {
    return { ok: false, error: getErrorMessage(caught, "Failed to load models") };
  }
}

export async function createCardAction(
  input: Omit<CreateCardInput, "owner_id">,
): Promise<ActionResult<CreateCardResponse>> {
  const userId = await requireUserId();
  try {
    if (input.name.length < CARD_NAME_MIN || input.name.length > CARD_NAME_MAX) {
      return {
        ok: false,
        error: `Card name must be between ${CARD_NAME_MIN} and ${CARD_NAME_MAX} characters`,
      };
    }
    const { active } = await getActiveWorkspace();
    if (!active) {
      return { ok: false, error: "No active workspace" };
    }
    const response = await cardService.create(active.workspace_id, {
      ...input,
      owner_id: userId,
    });
    revalidatePath("/welcome");
    return { ok: true, data: response };
  } catch (caught) {
    return { ok: false, error: getErrorMessage(caught, "Failed to create card") };
  }
}

export async function completeOnboardingAction(): Promise<ActionResult<void>> {
  await requireUserId();
  try {
    await userService.completeOnboarding();
    revalidatePath("/", "layout");
    return { ok: true, data: undefined };
  } catch (caught) {
    return { ok: false, error: getErrorMessage(caught, "Failed to complete onboarding") };
  }
}

export async function listOnboardingCardsAction(): Promise<ActionResult<CardWithNames[]>> {
  await requireUserId();
  try {
    const { active } = await getActiveWorkspace();
    if (!active) {
      return { ok: true, data: [] };
    }
    const cards = await cardService.list(active.workspace_id);
    return { ok: true, data: cards };
  } catch (caught) {
    return { ok: false, error: getErrorMessage(caught, "Failed to load cards") };
  }
}
