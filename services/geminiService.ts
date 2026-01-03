import { GoogleGenAI, Type } from "@google/genai";

const apiKey = process.env.API_KEY || '';
const ai = new GoogleGenAI({ apiKey });

export const getSmartMotivation = async (context: {
  userName: string,
  missedDays: number,
  streak: number,
  habitName?: string
}): Promise<string> => {
  if (!apiKey) {
    return "هر قدم کوچک ارزشمند است. ادامه بده!";
  }

  try {
    const prompt = `
      User: ${context.userName}.
      Current streak: ${context.streak}.
      Days missed recently: ${context.missedDays}.
      Habit focus: ${context.habitName || 'General wellness'}.
      
      Generate a short, punchy, inspiring 1-sentence motivational message in Persian (Farsi). 
      If they missed days, be gentle and encouraging (don't shame). 
      If they have a streak, celebrate it.
    `;

    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: prompt,
    });

    return response.text?.trim() || "تداوم کلید موفقیت است.";
  } catch (error) {
    console.error("Error generating motivation:", error);
    return "فردا فرصتی دوباره برای موفقیت است.";
  }
};