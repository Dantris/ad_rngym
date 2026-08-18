declare module 'resend' {
    export class Resend {
        constructor(apiKey: string);
        emails: {
            send(input: {
                from: string;
                to: string | string[];
                subject: string;
                html?: string;
                text?: string;
            }): Promise<{
                data: { id: string } | null;
                error: {
                    message: string;
                    name?: string;
                    statusCode?: number;
                } | null;
            }>;
        };
    }
}
