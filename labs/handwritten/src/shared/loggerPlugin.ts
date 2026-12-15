import type { InitializeHandlerOptions, InitializeMiddleware, Logger, Pluggable } from "@smithy/types";

/**
 * 입출력을 logger 에 남기는 미들웨어. @smithy/core 에는 없고(AWS 쪽은 @aws-sdk/core 의 getLoggerPlugin) 그래서 작게 다시 만들었다.
 * 로그에 남는 입출력은 Command 가 스키마에서 만든 inputFilterSensitiveLog/outputFilterSensitiveLog 를 거치므로
 * sensitive 트레이트가 붙은 필드는 가려진다. 에러 객체는 통째로 싣지 않고 이름/메시지만 남긴다.
 */
const loggerMiddleware: InitializeMiddleware<any, any> = (next, context) => async (args) => {
  const { logger, clientName, commandName, inputFilterSensitiveLog, outputFilterSensitiveLog } = context as {
    logger?: Logger;
    clientName?: string;
    commandName?: string;
    inputFilterSensitiveLog?: (i: any) => any;
    outputFilterSensitiveLog?: (o: any) => any;
  };
  try {
    const response = await next(args);
    logger?.info?.({
      clientName,
      commandName,
      input: inputFilterSensitiveLog ? inputFilterSensitiveLog(args.input) : undefined,
      output: outputFilterSensitiveLog ? outputFilterSensitiveLog(response.output) : undefined,
      metadata: (response.output as { $metadata?: unknown }).$metadata,
    });
    return response;
  } catch (error) {
    const e = error as { name?: string; message?: string; $metadata?: unknown };
    logger?.error?.({
      clientName,
      commandName,
      input: inputFilterSensitiveLog ? inputFilterSensitiveLog(args.input) : undefined,
      error: { name: e?.name, message: e?.message },
      metadata: e?.$metadata,
    });
    throw error;
  }
};

const loggerMiddlewareOptions: InitializeHandlerOptions = {
  name: "emonLoggerMiddleware",
  tags: ["LOGGER"],
  step: "initialize",
  override: true,
};

export const getEmonLoggerPlugin = (): Pluggable<any, any> => ({
  applyToStack: (clientStack) => {
    clientStack.add(loggerMiddleware, loggerMiddlewareOptions);
  },
});
