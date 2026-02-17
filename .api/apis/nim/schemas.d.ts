declare const InferInferPost: {
    readonly body: {
        readonly additionalProperties: false;
        readonly properties: {
            readonly prompt: {
                readonly description: "What you wish to see in the output image. A strong, descriptive prompt that clearly defines elements, colors, and subjects will lead to better results.";
                readonly maxLength: 10000;
                readonly title: "Prompt";
                readonly type: "string";
                readonly examples: readonly ["Now the mouse is holding pizza instead"];
            };
            readonly image: {
                readonly type: "null";
                readonly description: "An image input to edit. Preview API NIM supports only a predefined set of images. The image should be in form of `data:image/png;example_id,{example_id}` with example_id in a range [0,2]. ";
                readonly examples: readonly ["data:image/png;example_id,0", "data:image/png;example_id,1", "data:image/png;example_id,2"];
                readonly title: "Image";
            };
            readonly height: {
                readonly default: 1024;
                readonly description: "The image height in pixels. Supported heights=[1568, 1504, 1456, 1392, 1328, 1248, 1184, 1104, 1024, 944, 880, 832, 800, 752, 720, 688, 672].";
                readonly enum: readonly [1568, 1504, 1456, 1392, 1328, 1248, 1184, 1104, 1024, 944, 880, 832, 800, 752, 720, 688, 672];
                readonly title: "Height";
                readonly type: "integer";
            };
            readonly width: {
                readonly default: 1024;
                readonly description: "The image width in pixels. Supported widths=[672, 688, 720, 752, 800, 832, 880, 944, 1024, 1104, 1184, 1248, 1328, 1392, 1456, 1504, 1568].";
                readonly enum: readonly [1568, 1504, 1456, 1392, 1328, 1248, 1184, 1104, 1024, 944, 880, 832, 800, 752, 720, 688, 672];
                readonly title: "Width";
                readonly type: "integer";
            };
            readonly cfg_scale: {
                readonly default: 3.5;
                readonly description: "How strictly the diffusion process adheres to the prompt text (higher values keep your image closer to your prompt).";
                readonly exclusiveMinimum: 1;
                readonly maximum: 9;
                readonly title: "Cfg Scale";
                readonly type: "number";
            };
            readonly aspect_ratio: {
                readonly enum: readonly ["match_input_image", "9:21", "5:11", "1:2", "7:13", "3:5", "2:3", "3:4", "6:7", "1:1", "7:6", "4:3", "3:2", "5:3", "13:7", "2:1", "11:5", "21:9"];
                readonly type: readonly ["string"];
                readonly default: "match_input_image";
                readonly description: "Aspect ratio of the image to generate.";
                readonly title: "Aspect ratio";
            };
            readonly samples: {
                readonly default: 1;
                readonly description: "Number of images to generate. Only samples=1 is supported";
                readonly maximum: 1;
                readonly minimum: 1;
                readonly title: "Samples";
                readonly type: "integer";
            };
            readonly seed: {
                readonly default: 0;
                readonly description: "The seed which governs generation. Changing the seed with other inputs fixed results in different outputs. (Use 0 for a random seed)";
                readonly exclusiveMaximum: 4294967296;
                readonly minimum: 0;
                readonly title: "Seed";
                readonly type: "integer";
            };
            readonly steps: {
                readonly default: 30;
                readonly description: "The number of diffusion steps applied to generate an output image.";
                readonly maximum: 50;
                readonly minimum: 20;
                readonly title: "Steps";
                readonly type: "integer";
            };
        };
        readonly required: readonly ["prompt", "image"];
        readonly title: "ImageRequest";
        readonly type: "object";
        readonly $schema: "https://json-schema.org/draft/2020-12/schema#";
    };
    readonly response: {
        readonly "200": {
            readonly properties: {
                readonly artifacts: {
                    readonly items: {
                        readonly properties: {
                            readonly base64: {
                                readonly description: "A base64-encoded string of the generated image (JPEG)";
                                readonly examples: readonly ["/9j/4AAQSkZ...b+AVZ/9k="];
                                readonly title: "Base64";
                                readonly type: "string";
                            };
                            readonly finishReason: {
                                readonly description: "The result of the generation process. `SUCCESS` indicates success. `ERROR` indicates an error. `CONTENT_FILTERED` indicates the result affected by the content filter\n\n`CONTENT_FILTERED` `ERROR` `SUCCESS`";
                                readonly enum: readonly ["CONTENT_FILTERED", "ERROR", "SUCCESS"];
                                readonly title: "FinishReason";
                                readonly type: "string";
                            };
                            readonly seed: {
                                readonly description: "The seed used during generation";
                                readonly title: "Seed";
                                readonly type: "integer";
                            };
                        };
                        readonly required: readonly ["base64", "finishReason", "seed"];
                        readonly title: "Artifact";
                        readonly type: "object";
                    };
                    readonly maxItems: 1;
                    readonly minItems: 1;
                    readonly title: "Artifacts";
                    readonly type: "array";
                };
            };
            readonly required: readonly ["artifacts"];
            readonly title: "ImageResponse";
            readonly type: "object";
            readonly $schema: "https://json-schema.org/draft/2020-12/schema#";
        };
        readonly "422": {
            readonly properties: {
                readonly detail: {
                    readonly items: {
                        readonly properties: {
                            readonly loc: {
                                readonly items: {
                                    readonly anyOf: readonly [{
                                        readonly type: "string";
                                    }, {
                                        readonly type: "integer";
                                    }];
                                };
                                readonly title: "Location";
                                readonly type: "array";
                            };
                            readonly msg: {
                                readonly title: "Message";
                                readonly type: "string";
                            };
                            readonly type: {
                                readonly title: "Error Type";
                                readonly type: "string";
                            };
                        };
                        readonly required: readonly ["loc", "msg", "type"];
                        readonly title: "ValidationError";
                        readonly type: "object";
                    };
                    readonly title: "Detail";
                    readonly type: "array";
                };
            };
            readonly title: "HTTPValidationError";
            readonly type: "object";
            readonly $schema: "https://json-schema.org/draft/2020-12/schema#";
        };
    };
};
export { InferInferPost };
