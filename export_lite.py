"""Export the existing classifier during the build, without quantization."""

import numpy as np
import tensorflow as tf
from tensorflow.python.framework.convert_to_constants import convert_variables_to_constants_v2

from config import Config


def export():
    model = tf.keras.models.load_model(Config.MODEL_SAVE_PATH, compile=False)
    shape = (1, *Config.IMAGE_SIZE, 3)

    @tf.function(input_signature=[tf.TensorSpec(shape, tf.float32)])
    def classify(batch):
        return model(batch, training=False)

    frozen = convert_variables_to_constants_v2(classify.get_concrete_function())
    converter = tf.lite.TFLiteConverter.from_concrete_functions([frozen])
    converter.optimizations = []
    data = converter.convert()

    # Reject incompatible exports before publishing a new deployment.
    interpreter = tf.lite.Interpreter(model_content=data, num_threads=1)
    interpreter.allocate_tensors()
    rng = np.random.default_rng(42)
    for batch in (np.zeros(shape, np.float32), rng.uniform(0, 255, shape).astype(np.float32)):
        interpreter.set_tensor(interpreter.get_input_details()[0]["index"], batch)
        interpreter.invoke()
        score = interpreter.get_tensor(interpreter.get_output_details()[0]["index"])
        np.testing.assert_allclose(score, classify(batch).numpy(), atol=1e-5, equal_nan=False)

    Config.MODEL_SAVE_PATH.with_suffix(".tflite").write_bytes(data)
    print("Float32 export verified against the Keras classifier.")


if __name__ == "__main__":
    export()
